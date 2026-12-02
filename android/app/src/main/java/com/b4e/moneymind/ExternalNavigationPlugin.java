package com.b4e.moneymind;

import android.content.ActivityNotFoundException;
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

import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Нативный мост внешней навигации ИН-006 — ЗД-021.
 *
 * Выполняет операции ОС, недоступные WebView: открытие внешнего URL, запуск приложения,
 * перечисление установленных приложений и переход в приложение банка. Регистрируется в
 * {@link MainActivity}. Состав методов минимален (TM-N11): {@code openUrl}, {@code launchApp},
 * {@code listInstalledApps}, {@code openBank}.
 *
 * Безопасность (threat-model ИН-006 §5):
 * - F-04/TM-N8: перечисление приложений опирается на узкий блок {@code <queries>} в манифесте
 *   ({@code ACTION_MAIN}/{@code CATEGORY_LAUNCHER} и {@code ACTION_VIEW}); {@code QUERY_ALL_PACKAGES}
 *   не запрашивается и не используется;
 * - TM-N7/F-08: режим «Приложение» — явный intent по имени пакета ({@code getLaunchIntentForPackage}),
 *   что снижает риск перехвата; режим «Банк» — неявный intent + системный chooser (свой справочник
 *   банков не ведётся);
 * - TM-N4/TM-E1: {@code openUrl} принимает только абсолютный {@code http(s)} URL; прочие схемы
 *   отклоняются ({@code denied});
 * - TM-N3: реквизиты способа оплаты ({@code value}) не читаются сверх необходимого и не пишутся
 *   в логи; в плагине нет вызовов логирования, вывода в стандартные потоки и трассировки стека.
 *
 * Источник: docs/arch/ИН-006/contracts.md §1, §3, §5; runtime.md §5; architecture.md §6.1–6.3;
 * threat-model.md §5; docs/tree.yaml (ЗД-021).
 */
@CapacitorPlugin(name = "ExternalNavigation")
public class ExternalNavigationPlugin extends Plugin {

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
     * Режим «Банк»: неявный intent по реквизиту + системный chooser ОС. [КП-019, КП-022, КП-023]
     *
     * Пакет не задаётся: приложение банка выбирает система. Формат deep link/intent не
     * стандартизован (contracts §7) — значение передаётся вызывающим (PaymentOpener, ЗД-022);
     * при отсутствии обработчиков возвращается {@code no-handler} (пустое состояние, D2).
     */
    @PluginMethod
    public void openBank(PluginCall call) {
        String value = call.getString("value");
        if (value == null || value.trim().isEmpty()) {
            call.resolve(failure("not-configured"));
            return;
        }
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setData(Uri.parse(value.trim()));
        PackageManager packageManager = getContext().getPackageManager();
        if (packageManager.queryIntentActivities(intent, 0).isEmpty()) {
            call.resolve(failure("no-handler"));
            return;
        }
        try {
            Intent chooser = Intent.createChooser(intent, null);
            getContext().startActivity(chooser);
            call.resolve(ok());
        } catch (ActivityNotFoundException e) {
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
}
