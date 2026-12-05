' Opens BeforeExams as an offline app: starts the local server (hidden) if it is not running yet, then a Chrome app window.
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
here = fso.GetParentFolderName(WScript.ScriptFullName)
root = fso.GetParentFolderName(here)
url = "http://127.0.0.1:8130/"

Function Running()
  On Error Resume Next
  Set http = CreateObject("MSXML2.ServerXMLHTTP.6.0")
  http.setTimeouts 500, 500, 1000, 1000
  http.Open "GET", url & "robots.txt", False
  http.Send
  Running = (Err.Number = 0 And http.Status = 200)
End Function

If Not Running() Then
  sh.Run """" & root & "\.venv\Scripts\pythonw.exe"" """ & root & "\pipeline\local_app.py"" 8130", 0, False
  For i = 1 To 40
    WScript.Sleep 250
    If Running() Then Exit For
  Next
End If

chrome = sh.ExpandEnvironmentStrings("%ProgramFiles%") & "\Google\Chrome\Application\chrome.exe"
If Not fso.FileExists(chrome) Then chrome = sh.ExpandEnvironmentStrings("%LocalAppData%") & "\Google\Chrome\Application\chrome.exe"
sh.Run """" & chrome & """ --app=" & url & " --window-size=1400,900", 1, False
