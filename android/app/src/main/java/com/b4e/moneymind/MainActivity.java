package com.b4e.moneymind;

import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;

import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/**
 * Оболочка приложения Money Mind.
 *
 * Усиливает безопасность WebView для ИН-004 (TM-N4): навигация разрешена только по
 * схемам {@code http}/{@code https} (allow-list). Прочие схемы — {@code javascript:},
 * {@code file:}, {@code data:}, {@code intent:} и любые иные — блокируются, WebView
 * по ним не навигирует. Внешние http(s)-переходы открываются вне WebView — системным
 * браузером через {@link Bridge#launchIntent(Uri)} (режим «Ссылка» способа оплаты).
 *
 * Реквизиты способа оплаты ({@code payment_value}) в оболочке не читаются, не
 * логируются и не включаются в сообщения об ошибках (TM-N3).
 *
 * Регистрирует нативный мост внешней навигации {@link ExternalNavigationPlugin} (ЗД-021):
 * открытие URL, запуск приложения, чтение справочника банков, переход в приложение банка
 * (явный intent по пакету из справочника, ADR-008) и перечисление приложений выполняются
 * вне WebView, операциями ОС.
 */
public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Регистрация нативного моста до инициализации bridge (требование Capacitor 6).
        registerPlugin(ExternalNavigationPlugin.class);
        super.onCreate(savedInstanceState);
        // После инициализации bridge заменяем штатный клиент Capacitor на усиленный.
        // bridge == null, если WebView недоступен (BridgeActivity перешёл на no_webview) —
        // тогда усиливать нечего, приложение показывает экран без WebView.
        if (this.bridge != null) {
            this.bridge.setWebViewClient(new SecureWebViewClient(this.bridge));
        }
    }

    /**
     * Клиент WebView с allow-list схем (TM-N4). Расширяет штатный клиент Capacitor,
     * чтобы сохранить обработку локальных ресурсов приложения.
     */
    private static final class SecureWebViewClient extends BridgeWebViewClient {

        /** Разрешённые схемы навигации WebView: только http и https (TM-N4). */
        private static final Set<String> ALLOWED_SCHEMES =
            new HashSet<>(Arrays.asList("http", "https"));

        private final Bridge bridge;

        SecureWebViewClient(Bridge bridge) {
            super(bridge);
            this.bridge = bridge;
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return secureNavigation(request.getUrl());
        }

        @Deprecated
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, String url) {
            return secureNavigation(Uri.parse(url));
        }

        /**
         * http(s) делегируются Capacitor: локальные ресурсы приложения грузятся в
         * WebView, внешние открываются системным браузером (вне WebView). Любая иная
         * схема блокируется (возврат {@code true} — WebView по ней не навигирует).
         */
        private boolean secureNavigation(Uri uri) {
            String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.US);
            if (ALLOWED_SCHEMES.contains(scheme)) {
                return bridge.launchIntent(uri);
            }
            return true;
        }
    }
}
