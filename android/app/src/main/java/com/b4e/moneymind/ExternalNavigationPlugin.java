package com.b4e.moneymind;

import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Нативный мост внешней навигации ИН-006 — ЗД-021.
 *
 * Выполняет операции ОС, недоступные WebView: открытие внешнего URL, запуск приложения,
 * перечисление установленных приложений, чтение справочника банков и переход в приложение банка.
 * Регистрируется в {@link MainActivity}. Состав методов минимален (TM-N11): {@code openUrl},
 * {@code launchApp}, {@code listBanks}, {@code openBank}, {@code listInstalledApps}.
 *
 * Безопасность (threat-model ИН-006 §5; ADR-008):
 * - F-04/TM-N8: перечисление приложений опирается на узкий блок {@code <queries>} в манифесте
 *   ({@code ACTION_MAIN}/{@code CATEGORY_LAUNCHER}); режим «Банк» использует {@code <package>} по
 *   каждому банку справочника (определение «установлен» и явный intent по пакету).
 *   {@code QUERY_ALL_PACKAGES} не запрашивается и не используется;
 * - TM-N7/F-08: режим «Приложение» — явный intent по имени пакета
 *   ({@code getLaunchIntentForPackage}); режим «Банк» — **явный** intent по пакету выбранного банка
 *   из справочника ({@code setPackage}), системный chooser не участвует (ADR-008); реквизит
 *   дополнительно в {@code ClipData}/буфере обмена;
 * - TM-N4/TM-E1: {@code openUrl} принимает только абсолютный {@code http(s)} URL; прочие схемы
 *   отклоняются ({@code denied});
 * - TM-N13: справочник читается из ресурса поставки {@code assets/bank-directory.json};
 *   нечитаемый/невалидный ресурс даёт пустой список (приложение не падает);
 * - TM-N3: реквизиты способа оплаты ({@code value}) не читаются сверх необходимого и не пишутся
 *   в логи; в плагине нет вызовов логирования, вывода в стандартные потоки и трассировки стека.
 *
 * Источник: docs/arch/ИН-006/contracts.md §1, §3, §5; adr/008-bank-directory.md; runtime.md §5;
 * architecture.md §6.1–6.3; threat-model.md §5; docs/tree.yaml (ЗД-021, ЗД-031).
 */
@CapacitorPlugin(name = "ExternalNavigation")
public class ExternalNavigationPlugin extends Plugin {

    /** Имя ресурса справочника банков в assets (ADR-008). */
    private static final String BANK_DIRECTORY_ASSET = "bank-directory.json";

    /** Режим «Ссылка»: открыть абсолютный http(s) URL во внешнем приложении. [КП-017] */
    @PluginMethod
    public void openUrl(PluginCall call) {
        String url = call.getString("url");
        if (url == null || url.trim().isEmpty()) {
            call.resolve(failure("not-configured"));
            return;
        }
        Uri uri = Uri.parse(url.trim());
        String scheme = uri.getScheme();
        boolean absoluteHttp = uri.isAbsolute()
            && scheme != null
            && ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme));
        if (!absoluteHttp) {
            // Только абсолютный http(s): иные схемы не передаются во внешнее приложение (TM-N4/TM-E1).
            call.resolve(failure("denied"));
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            getContext().startActivity(intent);
            call.resolve(ok());
        } catch (ActivityNotFoundException e) {
            call.resolve(failure("no-handler"));
        }
    }

    /** Режим «Приложение»: запуск приложения явным intent по имени пакета. [КП-018, F-08] */
    @PluginMethod
    public void launchApp(PluginCall call) {
        String appId = call.getString("appId");
        if (appId == null || appId.trim().isEmpty()) {
            call.resolve(failure("not-configured"));
            return;
        }
        PackageManager packageManager = getContext().getPackageManager();
        // Явный intent по имени пакета: запускается именно выбранное приложение (TM-N7, F-08).
        Intent launch = packageManager.getLaunchIntentForPackage(appId.trim());
        if (launch == null) {
            call.resolve(failure("no-handler"));
            return;
        }
        try {
            getContext().startActivity(launch);
            call.resolve(ok());
        } catch (ActivityNotFoundException e) {
            call.resolve(failure("no-handler"));
        }
    }

    /** Список приложений для листа PICK через PackageManager (узкий {@code <queries>}). [КП-020] */
    @PluginMethod
    public void listInstalledApps(PluginCall call) {
        PackageManager packageManager = getContext().getPackageManager();
        Intent main = new Intent(Intent.ACTION_MAIN);
        main.addCategory(Intent.CATEGORY_LAUNCHER);
        List<ResolveInfo> resolved = packageManager.queryIntentActivities(main, 0);

        JSArray apps = new JSArray();
        Set<String> seen = new HashSet<>();
        for (ResolveInfo info : resolved) {
            if (info == null || info.activityInfo == null) {
                continue;
            }
            String packageName = info.activityInfo.packageName;
            if (packageName == null || packageName.isEmpty() || !seen.add(packageName)) {
                continue;
            }
            JSObject app = new JSObject();
            app.put("id", packageName);
            CharSequence label = info.loadLabel(packageManager);
            app.put("label", label == null ? packageName : label.toString());
            apps.put(app);
        }

        JSObject result = new JSObject();
        result.put("apps", apps);
        call.resolve(result);
    }

    /**
     * Режим «Банк»: список банков из встроенного справочника для листа CHOOSE. [КП-019, КП-023]
     *
     * Читает ресурс {@code assets/bank-directory.json} (ADR-008) и возвращает {@code BankInfo[]}:
     * {@code id} и {@code name} — из справочника, {@code installed} — по {@code PackageManager}
     * (пакет объявлен в {@code <queries>}). Список сортируется «установленные первыми».
     * Нечитаемый/невалидный ресурс даёт пустой список — приложение не падает (ADR-008, TM-N13).
     */
    @PluginMethod
    public void listBanks(PluginCall call) {
        PackageManager packageManager = getContext().getPackageManager();
        JSArray installed = new JSArray();
        JSArray others = new JSArray();
        for (BankEntry entry : readBankDirectory()) {
            JSObject bank = new JSObject();
            bank.put("id", entry.id);
            bank.put("name", entry.name);
            boolean isInstalled = isInstalled(packageManager, entry.packageName);
            bank.put("installed", isInstalled);
            if (isInstalled) {
                installed.put(bank);
            } else {
                others.put(bank);
            }
        }
        // «Установленные первыми» (contracts §2): сначала установленные, затем остальные.
        JSArray banks = new JSArray();
        for (int i = 0; i < installed.length(); i++) {
            banks.put(installed.opt(i));
        }
        for (int i = 0; i < others.length(); i++) {
            banks.put(others.opt(i));
        }
        JSObject result = new JSObject();
        result.put("banks", banks);
        call.resolve(result);
    }

    /**
     * Режим «Банк»: явный intent по пакету выбранного банка из справочника. [КП-022, ADR-008]
     *
     * Целевой пакет задаёт справочник ({@code bankId}); системный chooser не участвует — риск
     * перехвата снижен (TM-N7). Если у банка задан {@code deepLink} — {@code ACTION_VIEW} с
     * реквизитом по метке {@code {requisite}}/параметру {@code requisiteParam}; иначе —
     * {@code getLaunchIntentForPackage}. Реквизит дополнительно в {@code ClipData} и буфере обмена.
     * {@code ActivityNotFoundException}/{@code SecurityException} → {@code no-handler}
     * (приложение не падает, TM-N10). Банк не найден в справочнике → {@code not-configured}.
     */
    @PluginMethod
    public void openBank(PluginCall call) {
        String bankId = call.getString("bankId");
        String value = call.getString("value");
        if (!isNonEmpty(bankId) || !isNonEmpty(value)) {
            call.resolve(failure("not-configured"));
            return;
        }
        BankEntry entry = findBank(readBankDirectory(), bankId.trim());
        if (entry == null) {
            // Банка нет в справочнике: внешнего перехода нет, UI предлагает копирование реквизита.
            call.resolve(failure("not-configured"));
            return;
        }
        String requisite = value.trim();
        Intent intent = buildBankIntent(getContext().getPackageManager(), entry, requisite);
        if (intent == null) {
            call.resolve(failure("no-handler"));
            return;
        }
        // Явный intent по пакету из справочника: chooser не участвует (TM-N7, ADR-008).
        intent.setPackage(entry.packageName);
        // Реквизит — и в данных интента, и в ClipData/буфере обмена (пользователь вставляет вручную).
        ClipData clip = ClipData.newPlainText("requisite", requisite);
        intent.setClipData(clip);
        ClipboardManager clipboard =
            (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
        if (clipboard != null) {
            clipboard.setPrimaryClip(clip);
        }
        try {
            getContext().startActivity(intent);
            call.resolve(ok());
        } catch (ActivityNotFoundException e) {
            call.resolve(failure("no-handler"));
        } catch (SecurityException e) {
            // Пакет недоступен текущему процессу (видимость/политика) — безопасный отказ.
            call.resolve(failure("no-handler"));
        }
    }

    /** Успешный результат {@code OpenResult}. */
    private static JSObject ok() {
        JSObject result = new JSObject();
        result.put("ok", true);
        return result;
    }

    /** Отказ {@code OpenResult} с причиной. */
    private static JSObject failure(String reason) {
        JSObject result = new JSObject();
        result.put("ok", false);
        result.put("reason", reason);
        return result;
    }

    /** Читает и разбирает ресурс справочника; нечитаемый/невалидный ресурс — пустой список (ADR-008). */
    private List<BankEntry> readBankDirectory() {
        InputStream stream = null;
        try {
            stream = getContext().getAssets().open(BANK_DIRECTORY_ASSET);
            StringBuilder builder = new StringBuilder();
            BufferedReader reader =
                new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8));
            String line;
            while ((line = reader.readLine()) != null) {
                builder.append(line);
            }
            return parseBankDirectory(builder.toString());
        } catch (IOException e) {
            return new ArrayList<>();
        } finally {
            if (stream != null) {
                try {
                    stream.close();
                } catch (IOException ignored) {
                    // закрытие ресурса не критично для результата
                }
            }
        }
    }

    /** Разбирает JSON справочника; обязательны непустые id/name/packageName, иначе запись пропускается. */
    private static List<BankEntry> parseBankDirectory(String json) {
        List<BankEntry> entries = new ArrayList<>();
        try {
            JSONObject root = new JSONObject(json);
            JSONArray banks = root.optJSONArray("banks");
            if (banks == null) {
                return entries;
            }
            for (int i = 0; i < banks.length(); i++) {
                JSONObject bank = banks.optJSONObject(i);
                if (bank == null) {
                    continue;
                }
                String id = optString(bank, "id");
                String name = optString(bank, "name");
                String packageName = optString(bank, "packageName");
                if (id == null || name == null || packageName == null) {
                    continue;
                }
                entries.add(new BankEntry(
                    id, name, packageName,
                    optString(bank, "deepLink"), optString(bank, "requisiteParam")));
            }
        } catch (JSONException e) {
            return new ArrayList<>();
        }
        return entries;
    }

    /** Находит запись справочника по {@code bankId}; отсутствие — {@code null}. */
    private static BankEntry findBank(List<BankEntry> entries, String bankId) {
        for (BankEntry entry : entries) {
            if (entry.id.equals(bankId)) {
                return entry;
            }
        }
        return null;
    }

    /** Установлен ли пакет (пакет объявлен в {@code <queries>}; иначе {@code NameNotFoundException}). */
    private static boolean isInstalled(PackageManager packageManager, String packageName) {
        try {
            packageManager.getPackageInfo(packageName, 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    /**
     * Строит intent открытия банка: {@code ACTION_VIEW} с реквизитом, если задан {@code deepLink},
     * иначе launch intent пакета. {@code null}, если пакет недоступен (обрабатывается как {@code no-handler}).
     */
    private static Intent buildBankIntent(PackageManager packageManager, BankEntry entry, String requisite) {
        if (isNonEmpty(entry.deepLink)) {
            Uri uri = Uri.parse(withRequisite(entry.deepLink, entry.requisiteParam, requisite));
            return new Intent(Intent.ACTION_VIEW, uri);
        }
        return packageManager.getLaunchIntentForPackage(entry.packageName);
    }

    /**
     * Подставляет реквизит в {@code deepLink}: по метке {@code {requisite}} либо как
     * query-параметр {@code requisiteParam}. Реквизит percent-кодируется.
     */
    private static String withRequisite(String deepLink, String requisiteParam, String requisite) {
        String encoded = Uri.encode(requisite);
        if (deepLink.contains("{requisite}")) {
            return deepLink.replace("{requisite}", encoded);
        }
        if (isNonEmpty(requisiteParam)) {
            String separator = deepLink.contains("?") ? "&" : "?";
            return deepLink + separator + requisiteParam.trim() + "=" + encoded;
        }
        return deepLink;
    }

    /** Строка JSON по ключу; отсутствие/пусто/литерал {@code null} — {@code null}. */
    private static String optString(JSONObject object, String key) {
        Object raw = object.opt(key);
        if (raw == null || raw == JSONObject.NULL) {
            return null;
        }
        String value = raw.toString().trim();
        return value.isEmpty() ? null : value;
    }

    /** Непустая строка после обрезки. */
    private static boolean isNonEmpty(String value) {
        return value != null && !value.trim().isEmpty();
    }

    /** Запись справочника банков — ресурс {@code assets/bank-directory.json} (ADR-008). */
    private static final class BankEntry {
        final String id;
        final String name;
        final String packageName;
        final String deepLink;
        final String requisiteParam;

        BankEntry(String id, String name, String packageName, String deepLink, String requisiteParam) {
            this.id = id;
            this.name = name;
            this.packageName = packageName;
            this.deepLink = deepLink;
            this.requisiteParam = requisiteParam;
        }
    }
}
