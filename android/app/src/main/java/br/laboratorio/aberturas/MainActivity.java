package br.laboratorio.aberturas;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import androidx.webkit.WebViewAssetLoader;

// Abre o laboratorio.html embutido num endereço https local (appassets), para o Stockfish e o
// armazenamento do progresso funcionarem como no navegador. Links de fora abrem no navegador do celular.
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView web;
    private FrameLayout caixa;
    private boolean cheia;

    @Override
    protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        getWindow().setStatusBarColor(0xFF23291F);
        final WebViewAssetLoader carregador = new WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web = new WebView(this);
        web.setBackgroundColor(0xFF23291F);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        // Sem isto o Android aumenta só as letras, e elas saem dos botões. A página lê a escala e cresce por inteiro.
        s.setTextZoom(100);
        web.addJavascriptInterface(new Ponte(), "AppAndroid");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return carregador.shouldInterceptRequest(r.getUrl());
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return false;
                startActivity(new Intent(Intent.ACTION_VIEW, u));
                return true;
            }
        });
        caixa = new FrameLayout(this);
        caixa.setBackgroundColor(0xFF23291F);
        caixa.addView(web);
        caixa.setOnApplyWindowInsetsListener((v, i) -> { afastarDaCamera(i); return i.consumeSystemWindowInsets(); });
        setContentView(caixa);
        if (estado != null) web.restoreState(estado);
        else web.loadUrl("https://" + HOST + "/assets/laboratorio.html");
    }

    // A página avisa quando o tabuleiro entra ou sai da tela cheia (src/telacheia.js).
    private class Ponte {
        @JavascriptInterface
        public void telaCheia(final boolean on) {
            runOnUiThread(() -> { if (cheia != on) { cheia = on; barras(); } });
        }

        // Tamanho de letra escolhido nos ajustes do Android (1 é o padrão).
        @JavascriptInterface
        public float escalaDoTexto() {
            return getResources().getConfiguration().fontScale;
        }
    }

    // Em tela cheia somem a barra de status e a de navegação; deslizar da borda mostra as duas por um instante.
    @SuppressWarnings("deprecation")
    private void barras() {
        if (Build.VERSION.SDK_INT >= 28) {
            // Usa também a faixa da câmera, que de outro modo ficaria preta. A margem vem de afastarDaCamera.
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = cheia ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
                : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_DEFAULT;
            getWindow().setAttributes(p);
        }
        getWindow().getDecorView().setSystemUiVisibility(cheia
            ? View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            : View.SYSTEM_UI_FLAG_VISIBLE);
        caixa.requestApplyInsets();
    }

    // Em tela cheia a página ocupa a faixa da câmera; a margem impede que a câmera cubra o tabuleiro.
    private void afastarDaCamera(WindowInsets i) {
        if (Build.VERSION.SDK_INT < 28) return;
        WindowInsets raiz = getWindow().getDecorView().getRootWindowInsets();
        DisplayCutout c = (raiz != null ? raiz : i).getDisplayCutout();
        if (cheia && c != null) caixa.setPadding(c.getSafeInsetLeft(), c.getSafeInsetTop(), c.getSafeInsetRight(), c.getSafeInsetBottom());
        else caixa.setPadding(0, 0, 0, 0);
    }

    // O teclado e a troca de app trazem as barras de volta.
    @Override
    public void onWindowFocusChanged(boolean foco) {
        super.onWindowFocusChanged(foco);
        if (foco && cheia) barras();
    }

    @Override
    protected void onSaveInstanceState(Bundle estado) {
        super.onSaveInstanceState(estado);
        web.saveState(estado);
    }

    @Override
    public void onBackPressed() {
        if (cheia) web.evaluateJavascript("dispatchEvent(new Event('voltar-do-app'))", null);
        else if (web.canGoBack()) web.goBack(); else super.onBackPressed();
    }
}
