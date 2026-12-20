# Gera "Laboratorio de Aberturas.exe" a partir de laboratorio.html.
# Uso: powershell -ExecutionPolicy Bypass -File programa\gerar.ps1 [-Destino pasta]
param([string]$Destino = [Environment]::GetFolderPath('Desktop'))
$ErrorActionPreference = 'Stop'
$aqui = $PSScriptRoot; $raiz = Split-Path $aqui
$versao = '1.0.4402.50'; $sdk = Join-Path $aqui 'webview2'
if (-not (Test-Path "$sdk\lib")) {
  [Net.ServicePointManager]::SecurityProtocol = 'Tls12'
  Invoke-WebRequest "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$versao/microsoft.web.webview2.$versao.nupkg" -OutFile "$aqui\webview2.zip" -UseBasicParsing
  Expand-Archive "$aqui\webview2.zip" $sdk; Remove-Item "$aqui\webview2.zip"
}
$lib = (Get-ChildItem "$sdk\lib" -Directory -Filter 'net4*' | Select-Object -First 1).FullName
$core = "$lib\Microsoft.Web.WebView2.Core.dll"; $forms = "$lib\Microsoft.Web.WebView2.WinForms.dll"
$nativa = "$sdk\runtimes\win-x64\native\WebView2Loader.dll"
$saida = Join-Path $Destino ('Laborat' + [char]0xF3 + 'rio de Aberturas.exe')
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 `
  "/out:$saida" "/win32icon:$aqui\icone.ico" "/win32manifest:$aqui\app.manifest" "/r:$core" "/r:$forms" `
  "/resource:$core,Microsoft.Web.WebView2.Core.dll" "/resource:$forms,Microsoft.Web.WebView2.WinForms.dll" `
  "/resource:$nativa,WebView2Loader.dll" "/resource:$raiz\laboratorio.html,laboratorio.html" "$aqui\Programa.cs"
if ($LASTEXITCODE) { throw 'A compilacao falhou.' }
Get-Item $saida | Select-Object FullName, Length
