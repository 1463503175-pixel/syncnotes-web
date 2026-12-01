Set sh = CreateObject("WScript.Shell")
Set fs = CreateObject("Scripting.FileSystemObject")
scriptPath = fs.BuildPath(fs.GetParentFolderName(WScript.ScriptFullName), "start-notebook-hidden.vbs")
sh.Run "wscript.exe """ & scriptPath & """", 0, False
WScript.Sleep 800
sh.Run "http://localhost:8765/", 1, False
