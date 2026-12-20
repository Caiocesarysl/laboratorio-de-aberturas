// Janela do Windows que mostra o laboratório. O HTML e as bibliotecas vão embutidos no próprio .exe.
using System;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("Laboratório de Aberturas")]
[assembly: AssemblyProduct("Laboratório de Aberturas")]
[assembly: AssemblyVersion("1.0.0.0")]

static class Programa
{
    public static readonly string Pasta = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "LaboratorioDeAberturas");

    public static byte[] Recurso(string nome)
    {
        using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream(nome))
        {
            if (s == null) return null;
            var m = new MemoryStream(); s.CopyTo(m); return m.ToArray();
        }
    }

    [STAThread]
    static void Main()
    {
        AppDomain.CurrentDomain.AssemblyResolve += (o, e) =>
        {
            var b = Recurso(new AssemblyName(e.Name).Name + ".dll");
            return b == null ? null : Assembly.Load(b);
        };
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Abrir();
    }

    [MethodImpl(MethodImplOptions.NoInlining)]
    static void Abrir() { Application.Run(new Janela()); }
}

class Janela : Form
{
    const string Endereco = "https://laboratorio.local/";
    readonly WebView2 web = new WebView2();

    public Janela()
    {
        Text = "Laboratório de Aberturas";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(0x23, 0x29, 0x1f);
        var area = Screen.PrimaryScreen.WorkingArea;
        Size = new Size((int)(area.Width * .9), (int)(area.Height * .92));
        MinimumSize = new Size(420, 520);
        StartPosition = FormStartPosition.CenterScreen;
        web.Dock = DockStyle.Fill;
        web.DefaultBackgroundColor = BackColor;
        Controls.Add(web);
        Load += Iniciar;
    }

    async void Iniciar(object o, EventArgs e)
    {
        try
        {
            var nativa = Path.Combine(Programa.Pasta, "bin");
            Directory.CreateDirectory(nativa);
            var dll = Path.Combine(nativa, "WebView2Loader.dll");
            var bytes = Programa.Recurso("WebView2Loader.dll");
            // Com outra janela aberta o arquivo já existe e está em uso: não é preciso regravar.
            if (!File.Exists(dll) || new FileInfo(dll).Length != bytes.Length) File.WriteAllBytes(dll, bytes);
            CoreWebView2Environment.SetLoaderDllFolderPath(nativa);

            var amb = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Programa.Pasta, "dados"));
            await web.EnsureCoreWebView2Async(amb);
            var c = web.CoreWebView2;
            c.Settings.IsStatusBarEnabled = false;
            c.AddWebResourceRequestedFilter(Endereco + "*", CoreWebView2WebResourceContext.All);
            c.WebResourceRequested += (s, a) =>
            {
                a.Response = amb.CreateWebResourceResponse(new MemoryStream(Programa.Recurso("laboratorio.html")), 200, "OK", "Content-Type: text/html; charset=utf-8");
            };
            c.Navigate(Endereco);
        }
        catch (Exception x)
        {
            MessageBox.Show("Não foi possível abrir o laboratório.\n\nO programa usa o Microsoft Edge WebView2, que já vem no Windows 11. Se ele foi removido, instale-o pelo site da Microsoft e abra de novo.\n\nDetalhe: " + x.Message, Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }
    }
}
