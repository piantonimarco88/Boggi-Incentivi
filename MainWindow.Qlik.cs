using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

namespace BoggiIncentivi
{
    // Ponte verso l'estrattore Qlik (Boggi Incentivi Data Extractor, installato a parte).
    //
    // L'app non conosce credenziali Qlik/SQL: le gestisce l'estrattore (DPAPI, stesso utente Windows).
    // Qui si fa solo:
    //   - lancio del motore CLI (Extract_Incentivi.ps1) con anno/mese/modo validati;
    //   - ricerca dell'ultima estrazione COMPLETATA per modo+anno+mese;
    //   - consegna dei CSV alla pagina (che li converte e li passa ai loader esistenti).
    //
    // Messaggi JS -> C#:  qlikInfo | qlikExtract | qlikLatest | qlikCancel
    // Messaggi C# -> JS:  qlikInfo:<json> | qlikProgress:<json> | qlikDone:<json> | qlikLatest:<json>
    public partial class MainWindow
    {
        private static readonly string QlikEngineDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "Programs", "BoggiIncentiviExtractor");
        private static readonly string QlikEnginePath = Path.Combine(QlikEngineDir, "Extract_Incentivi.ps1");
        // Stessa configurazione dell'estrattore (cartella di output e scadenza chiave Qlik)
        private static string QlikConfigPath => Path.Combine(AppDataRoot, "config.json");
        private static string QlikCredDir => Path.Combine(AppDataRoot, "credentials");

        private static readonly Regex QlikStepRe = new Regex(@"\[PASSO (\d+)/(\d+)\]\s*(.+)$", RegexOptions.Compiled);
        private static readonly Regex QlikRunRe = new Regex(@"Cartella:\s*(.+)$", RegexOptions.Compiled);

        private static readonly string[] QlikConsDatasets = { "SAS_STORE", "SAS_FC", "BDG", "USA" };
        private static readonly string[] QlikPrevDatasets = { "SY_LY", "SUBSCRIPTION_LY" };
        // Premi FC+VM (modalita' CLI FcVmConsuntivo / FcVmPreventivo dell'estrattore)
        private static readonly string[] QlikFcConsDatasets = { "SAS_STORE", "SAS_FC", "FCVM_RESULTS", "FCVM_PREV" };
        private static readonly string[] QlikFcPrevDatasets = { "FCVM_SYLY" };

        private static string[] QlikExpected(string mode) =>
            mode == "Preventivo" ? QlikPrevDatasets
            : mode == "FcVmConsuntivo" ? QlikFcConsDatasets
            : mode == "FcVmPreventivo" ? QlikFcPrevDatasets
            : QlikConsDatasets;

        private Process _qlikProc;
        private CancellationTokenSource _qlikCts;
        private bool _qlikBusy;
        private bool _qlikUserCancel;   // true se l'estrazione e' stata fermata dall'utente (e non per timeout)

        // ── dispatcher ─────────────────────────────────────────────────────────
        private async Task HandleQlikMessage(string type, JsonNode json)
        {
            try
            {
                switch (type)
                {
                    case "qlikInfo":
                        QlikPost("qlikInfo:", QlikInfo());
                        break;
                    case "qlikCancel":
                        _qlikUserCancel = true;
                        try { _qlikCts?.Cancel(); } catch { }
                        break;
                    case "qlikLatest":
                    {
                        var reqId = json?["reqId"]?.GetValue<string>() ?? "";
                        var mode = QlikMode(json?["mode"]?.GetValue<string>());
                        var year = json?["year"]?.GetValue<int>() ?? 0;
                        var month = json?["month"]?.GetValue<int>() ?? 0;
                        var want = json?["want"]?.AsArray().Select(n => n?.GetValue<string>()).Where(s => !string.IsNullOrEmpty(s)).ToArray();
                        var res = await Task.Run(() => QlikLatestPayload(mode, year, month, null, want));
                        res["reqId"] = reqId;
                        QlikPost("qlikLatest:", res);
                        break;
                    }
                    case "qlikExtract":
                    {
                        var reqId = json?["reqId"]?.GetValue<string>() ?? "";
                        var mode = QlikMode(json?["mode"]?.GetValue<string>());
                        var year = json?["year"]?.GetValue<int>() ?? 0;
                        var month = json?["month"]?.GetValue<int>() ?? 0;
                        var want = json?["want"]?.AsArray().Select(n => n?.GetValue<string>()).Where(s => !string.IsNullOrEmpty(s)).ToArray();
                        var res = await QlikExtract(mode, year, month, want, reqId);
                        res["reqId"] = reqId;
                        QlikPost("qlikDone:", res);
                        break;
                    }
                }
            }
            catch (Exception ex)
            {
                SetStatus("Errore Qlik: " + ex.Message);
                QlikPost("qlikDone:", new JsonObject { ["ok"] = false, ["error"] = "Errore interno: " + ex.Message });
            }
        }

        // ── helpers ────────────────────────────────────────────────────────────
        private static string QlikMode(string m) =>
            string.Equals(m, "Preventivo", StringComparison.OrdinalIgnoreCase) ? "Preventivo"
            : string.Equals(m, "Consuntivo", StringComparison.OrdinalIgnoreCase) ? "Consuntivo"
            : string.Equals(m, "FcVmConsuntivo", StringComparison.OrdinalIgnoreCase) ? "FcVmConsuntivo"
            : string.Equals(m, "FcVmPreventivo", StringComparison.OrdinalIgnoreCase) ? "FcVmPreventivo" : null;

        private void QlikPost(string prefix, JsonNode payload)
        {
            var text = prefix + payload.ToJsonString();
            Dispatcher.Invoke(() =>
            {
                try { WebView.CoreWebView2.PostWebMessageAsString(text); } catch { }
            });
        }

        private static JsonNode QlikReadConfig()
        {
            try
            {
                if (File.Exists(QlikConfigPath))
                    return JsonNode.Parse(File.ReadAllText(QlikConfigPath));
            }
            catch { }
            return null;
        }

        private static string QlikOutputFolder()
        {
            var cfg = QlikReadConfig();
            var f = cfg?["output_folder"]?.GetValue<string>();
            if (!string.IsNullOrWhiteSpace(f) && Path.IsPathRooted(f)) return f;
            return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "Incentivi");
        }

        private JsonObject QlikInfo()
        {
            var cfg = QlikReadConfig();
            return new JsonObject
            {
                ["supported"] = true,
                ["engineFound"] = File.Exists(QlikEnginePath),
                ["enginePath"] = QlikEnginePath,
                ["outputFolder"] = QlikOutputFolder(),
                ["qlikCredential"] = File.Exists(Path.Combine(QlikCredDir, "qlik_api_key.enc")) || File.Exists(Path.Combine(AppDataRoot, "qlik_api_key.enc")),
                ["sqlCredential"] = File.Exists(Path.Combine(QlikCredDir, "sql_powerbi.enc")),
                ["qlikExpiry"] = cfg?["qlik_expiry"]?.GetValue<string>() ?? "",
                ["busy"] = _qlikBusy
            };
        }

        // Estrazione COMPLETATA piu' recente per modo+anno+mese (Entrambi vale per entrambi i modi).
        // Esclude cartelle con ERRORE.json o _IN_PROGRESS e verifica che i CSV dichiarati esistano.
        private static (string dir, JsonNode manifest, DateTimeOffset at)? QlikFindLatest(string mode, int year, int month, DateTimeOffset? notBefore)
        {
            var expected = QlikExpected(mode);
            var baseDir = Path.Combine(QlikOutputFolder(), $"{year}{month:00}");
            if (!Directory.Exists(baseDir)) return null;
            (string, JsonNode, DateTimeOffset)? best = null;
            foreach (var dir in Directory.GetDirectories(baseDir, "INCENTIVI_*"))
            {
                try
                {
                    var marker = Path.Combine(dir, "COMPLETATO.json");
                    if (!File.Exists(marker)) continue;
                    if (File.Exists(Path.Combine(dir, "ERRORE.json")) || Directory.Exists(Path.Combine(dir, "_IN_PROGRESS"))) continue;
                    var m = JsonNode.Parse(File.ReadAllText(marker));
                    if (m?["status"]?.GetValue<string>() != "COMPLETATO") continue;
                    if (m["retail_year"]?.GetValue<int>() != year || m["retail_month"]?.GetValue<int>() != month) continue;
                    var mm = m["mode"]?.GetValue<string>();
                    // "Entrambi" (estrazione completa Consuntivo+Preventivo) vale solo per i due modi classici
                    if (mm != mode && !(mm == "Entrambi" && (mode == "Consuntivo" || mode == "Preventivo"))) continue;
                    var ds = m["datasets"]?.AsArray();
                    if (ds == null) continue;
                    var names = ds.Select(d => d?["dataset"]?.GetValue<string>()).ToHashSet();
                    if (!expected.All(names.Contains)) continue;
                    var filesOk = ds.All(d =>
                        File.Exists(Path.Combine(dir, (d?["file"]?.GetValue<string>() ?? "").Replace('/', Path.DirectorySeparatorChar))));
                    if (!filesOk) continue;
                    var at = DateTimeOffset.TryParse(m["completed_at"]?.GetValue<string>(), out var a) ? a : File.GetLastWriteTimeUtc(marker);
                    if (notBefore.HasValue && at < notBefore.Value) continue;
                    if (best == null || at > best.Value.Item3) best = (dir, m, at);
                }
                catch { /* cartella illeggibile: ignorata */ }
            }
            return best;
        }

        private static JsonObject QlikLatestPayload(string mode, int year, int month, DateTimeOffset? notBefore, string[] want)
        {
            if (mode == null || year < 2023 || year > 2100 || month < 1 || month > 12)
                return new JsonObject { ["ok"] = false, ["found"] = false, ["error"] = "Parametri non validi." };
            var latest = QlikFindLatest(mode, year, month, notBefore);
            if (latest == null)
                return new JsonObject { ["ok"] = true, ["found"] = false, ["mode"] = mode, ["year"] = year, ["month"] = month };
            var (dir, manifest, at) = latest.Value;
            var wanted = QlikExpected(mode);
            if (want != null && want.Length > 0) wanted = wanted.Where(want.Contains).ToArray();
            var datasets = new JsonObject();
            foreach (var d in manifest["datasets"].AsArray())
            {
                var name = d?["dataset"]?.GetValue<string>();
                if (name == null || !wanted.Contains(name)) continue;
                var path = Path.Combine(dir, d["file"].GetValue<string>().Replace('/', Path.DirectorySeparatorChar));
                datasets[name] = new JsonObject
                {
                    ["rows"] = d["rows"]?.GetValue<int>() ?? 0,
                    ["rawRows"] = d["raw_rows"]?.GetValue<int>() ?? 0,
                    ["csv"] = File.ReadAllText(path)   // rileva e toglie il BOM UTF-8
                };
            }
            var warnings = new JsonArray();
            if (manifest["warnings"] is JsonArray wa) foreach (var w in wa) warnings.Add(w?.GetValue<string>() ?? "");
            return new JsonObject
            {
                ["ok"] = true,
                ["found"] = true,
                ["mode"] = mode,
                ["year"] = year,
                ["month"] = month,
                ["runDir"] = dir,
                ["runName"] = Path.GetFileName(dir),
                ["completedAt"] = at.ToString("o"),
                ["durationSeconds"] = manifest["duration_seconds"]?.GetValue<double>() ?? 0,
                // misura Subscription usata dall'estrattore ("week" dal 07/12/2026; assente nelle estrazioni precedenti)
                ["subscriptionMeasure"] = manifest["subscription_measure"]?.GetValue<string>() ?? "",
                ["warnings"] = warnings,
                ["datasets"] = datasets
            };
        }

        // ── estrazione ─────────────────────────────────────────────────────────
        private async Task<JsonObject> QlikExtract(string mode, int year, int month, string[] want, string reqId)
        {
            if (mode == null || year < 2023 || year > 2100 || month < 1 || month > 12)
                return new JsonObject { ["ok"] = false, ["error"] = "Modo, anno o mese non validi." };
            if (_qlikBusy)
                return new JsonObject { ["ok"] = false, ["error"] = "Un'estrazione è già in corso." };
            if (!File.Exists(QlikEnginePath))
                return new JsonObject { ["ok"] = false, ["error"] = "Estrattore Qlik non installato (" + QlikEnginePath + "). Eseguire INSTALLA.bat del pacchetto Boggi Incentivi Extractor." };

            var outDir = QlikOutputFolder();
            try { Directory.CreateDirectory(outDir); }
            catch (Exception ex) { return new JsonObject { ["ok"] = false, ["error"] = "Cartella di output non utilizzabile: " + ex.Message }; }

            _qlikBusy = true;
            _qlikUserCancel = false;
            _qlikCts = new CancellationTokenSource(TimeSpan.FromMinutes(10));
            var started = DateTimeOffset.Now.AddSeconds(-5);
            var lastError = "";
            var sbErr = new StringBuilder();
            try
            {
                var psPath = Path.Combine(Environment.SystemDirectory, "WindowsPowerShell", "v1.0", "powershell.exe");
                var psi = new ProcessStartInfo(psPath)
                {
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    RedirectStandardOutput = true,
                    RedirectStandardError = true,
                    WorkingDirectory = QlikEngineDir
                };
                foreach (var a in new[] { "-NoLogo", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", QlikEnginePath,
                                          "-RetailYear", year.ToString(), "-RetailMonth", month.ToString(),
                                          "-Mode", mode, "-Destination", outDir })
                    psi.ArgumentList.Add(a);

                _qlikProc = new Process { StartInfo = psi, EnableRaisingEvents = true };
                _qlikProc.OutputDataReceived += (s, e) =>
                {
                    if (string.IsNullOrEmpty(e.Data)) return;
                    var m = QlikStepRe.Match(e.Data);
                    if (m.Success)
                        QlikPost("qlikProgress:", new JsonObject
                        {
                            ["reqId"] = reqId,
                            ["step"] = int.Parse(m.Groups[1].Value),
                            ["total"] = int.Parse(m.Groups[2].Value),
                            ["label"] = m.Groups[3].Value.Trim()
                        });
                    // Il messaggio utile e' quello di «ESITO: ERRORE | <causa>»; le righe ERROR successive sono eccezioni interne e stack trace.
                    if (e.Data.Contains("| ERROR |"))
                    {
                        var msg = e.Data.Substring(e.Data.IndexOf("| ERROR |") + 9).Trim();
                        const string esito = "ESITO: ERRORE |";
                        if (msg.StartsWith(esito)) lastError = msg.Substring(esito.Length).Trim();
                        else if (string.IsNullOrEmpty(lastError)) lastError = msg;
                    }
                };
                _qlikProc.ErrorDataReceived += (s, e) => { if (!string.IsNullOrEmpty(e.Data) && sbErr.Length < 4000) sbErr.AppendLine(e.Data); };
                SetStatus($"Estrazione Qlik {mode} {year}/{month:00} in corso…");
                _qlikProc.Start();
                _qlikProc.BeginOutputReadLine();
                _qlikProc.BeginErrorReadLine();

                try { await _qlikProc.WaitForExitAsync(_qlikCts.Token); }
                catch (OperationCanceledException)
                {
                    try { _qlikProc.Kill(true); } catch { }
                    SetStatus("Estrazione Qlik interrotta");
                    return new JsonObject { ["ok"] = false, ["cancelled"] = _qlikUserCancel, ["error"] = _qlikUserCancel ? "Estrazione annullata." : "Estrazione scaduta dopo 10 minuti: interrotta." };
                }
                await Task.Run(() => _qlikProc.WaitForExit());   // svuota i flussi redirezionati
                var exit = _qlikProc.ExitCode;

                // L'esito si decide dal marker COMPLETATO.json prodotto dopo l'avvio, non dal solo exit code
                // (come nella versione 1.3 dell'estrattore: Windows PowerShell puo' non restituire l'ExitCode).
                var res = await Task.Run(() => QlikLatestPayload(mode, year, month, started, want));
                if (res["found"]?.GetValue<bool>() == true && exit == 0)
                {
                    SetStatus($"Estrazione Qlik completata ({mode} {year}/{month:00})");
                    return res;
                }
                var detail = !string.IsNullOrEmpty(lastError) ? lastError : sbErr.ToString().Trim();
                if (string.IsNullOrEmpty(detail)) detail = "Il motore si è interrotto senza errore registrato.";
                SetStatus("Estrazione Qlik non riuscita");
                return new JsonObject { ["ok"] = false, ["error"] = $"Estrazione non riuscita (exit {exit}): {detail}" };
            }
            catch (Exception ex)
            {
                return new JsonObject { ["ok"] = false, ["error"] = "Avvio estrazione non riuscito: " + ex.Message };
            }
            finally
            {
                _qlikBusy = false;
                try { _qlikProc?.Dispose(); } catch { }
                _qlikProc = null;
                try { _qlikCts?.Dispose(); } catch { }
                _qlikCts = null;
            }
        }
    }
}
