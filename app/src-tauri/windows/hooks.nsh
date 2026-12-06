; .ics is a calendar file. The bundle's file association registers the extension.
; This names the type, so Windows also treats it as text/calendar.
; The association macro reads SHELL_CONTEXT. The installer uses SHCTX for the same key.
!ifndef SHELL_CONTEXT
  !define SHELL_CONTEXT SHCTX
!endif

!macro NSIS_HOOK_POSTINSTALL
  WriteRegStr SHCTX "Software\Classes\.ics" "Content Type" "text/calendar"
  WriteRegStr SHCTX "Software\Classes\.ics" "PerceivedType" "text"
  WriteRegStr SHCTX "Software\Classes\MIME\Database\Content Type\text/calendar" "Extension" ".ics"
!macroend
