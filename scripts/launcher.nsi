Target amd64-unicode
Unicode true
RequestExecutionLevel user
ManifestDPIAware true
ManifestSupportedOS all
Name "Vortex Couch"
Caption "Vortex Couch"
Icon "logo.ico"
OutFile "../release/VortexCouch-${VC_VERSION}-Windows-x64.exe"
SilentInstall silent
AutoCloseWindow true
SetCompressor /FINAL zlib
SetDateSave on
CRCCheck force
AllowSkipFiles off
VIProductVersion "${VC_VERSION}.0"
VIAddVersionKey "ProductName" "Vortex Couch"
VIAddVersionKey "FileDescription" "Vortex Couch — Fullscreen launcher"
VIAddVersionKey "ProductVersion" "${VC_VERSION}"
VIAddVersionKey "FileVersion" "${VC_VERSION}.0"
VIAddVersionKey "OriginalFilename" "VortexCouch-${VC_VERSION}-Windows-x64.exe"
VIAddVersionKey "LegalCopyright" "Independent client. See the bundled third-party notices."
Section
  SetShellVarContext current
  StrCmp $LOCALAPPDATA "" error
  StrCpy $INSTDIR "$LOCALAPPDATA\VortexCouch\Runtime\${VC_VERSION}-${VC_BUILD}"
  ClearErrors
  SetOutPath "$INSTDIR"
  IfErrors error
  SetOverwrite ifdiff
  File /r "../release/VortexCouch/*"
  IfErrors error
  SetOutPath "$INSTDIR"
  IfFileExists "$INSTDIR\VortexCouch.exe" +2 0
  Goto error
  IfFileExists "$INSTDIR\resources\app.asar" +2 0
  Goto error
  ClearErrors
  ExecWait '"$INSTDIR\VortexCouch.exe"' $0
  IfErrors error
  SetErrorLevel $0
  Quit
error:
  MessageBox MB_OK|MB_ICONSTOP "Vortex Couch could not start. Please check available disk space and write access to your local app data folder."
  SetErrorLevel 1
SectionEnd
