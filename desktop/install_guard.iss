[Code]
// Keep the exclusive read check. Capture the Windows error before any retry.
// Only the three fixed roles and numeric results go into Studio's log markers.
// The hosted Inno 6 compiler emits a 32-bit Setup, even for an x64 payload.
function StudioOpen(FileName: String; Access, Sharing: Cardinal; Security: Integer;
                    Disposition, Flags: Cardinal; TemplateFile: Integer): Integer;
  external 'CreateFileW@kernel32.dll stdcall setuponly';
function StudioClose(Handle: Integer): Boolean;
  external 'CloseHandle@kernel32.dll stdcall setuponly';

procedure StudioReport(Role, State: String; Attempt, Code: Integer);
begin
  Log('Studio probe: ' + Role + ' ' + State + ' ' + IntToStr(Attempt) + ' ' + IntToStr(Code));
end;

function StudioCheck(FileName, Role: String; var Probe: Integer): String;
var
  Attempt, Code: Integer;
  SharingOnly: Boolean;
begin
  Result := '';
  SharingOnly := True;
  for Attempt := 1 to 9 do
  begin
    // GENERIC_READ, no sharing, OPEN_EXISTING. Never create or write a target.
    Probe := StudioOpen(FileName, $80000000, 0, 0, 3, 0, 0);
    if Probe <> -1 then
    begin
      // Keep this read until all three checks finish. A reader arriving
      // while a later role is busy cannot take back an earlier role.
      StudioReport(Role, 'ready', Attempt, 0);
      Exit;
    end;
    Code := DLLGetLastError;
    // Clean installation. A file disappearing during a retry is not a pass.
    if (Attempt = 1) and ((Code = 2) or (Code = 3)) then
    begin
      StudioReport(Role, 'absent', Attempt, Code);
      Exit;
    end;
    // Four extra waits only for uninterrupted ERROR_SHARING_VIOLATION.
    if Code <> 32 then
      SharingOnly := False;
    if (Attempt < 5) or ((Attempt < 9) and SharingOnly) then
    begin
      StudioReport(Role, 'waiting', Attempt, Code);
      Sleep(150);
    end
    else
    begin
      StudioReport(Role, 'refused', Attempt, Code);
      Break;
    end;
  end;
  if (Code = 32) or (Code = 33) then
  begin
    Log('Studio setup guard: busy destination');
    Result := 'The Studio ' + Role + ' file is in use. Close Studio and other apps using it, then try again.';
  end
  else if Code = 5 then
    Result := 'Windows denied access to the Studio ' + Role + ' file. Check file and folder permissions.'
  else
    Result := 'Setup could not check the Studio ' + Role + ' file. Check that the original installation is accessible.';
  Result := Result + ' Windows error ' + IntToStr(Code) + '.';
end;

procedure StudioRelease(Probe: Integer; Role: String; var Failure: String);
var
  Code: Integer;
begin
  if Probe = -1 then
    Exit;
  if not StudioClose(Probe) then
  begin
    Code := DLLGetLastError;
    // An extra marker invalidates the earlier ready sequence in the parser.
    StudioReport(Role, 'close-failed', 1, Code);
    Failure := 'Setup could not release the Studio ' + Role + ' check. Windows error ' + IntToStr(Code) + '.';
  end;
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  ExeProbe, EditorProbe, MetadataProbe: Integer;
  Failure: String;
begin
  ExeProbe := -1;
  EditorProbe := -1;
  MetadataProbe := -1;
  try
    Failure := StudioCheck(ExpandConstant('{app}\VolcaRevivalStudio.exe'), 'executable', ExeProbe);
    if Failure = '' then
      Failure := StudioCheck(ExpandConstant('{app}\resources\app\studio.html'), 'editor', EditorProbe);
    if Failure = '' then
      Failure := StudioCheck(ExpandConstant('{app}\resources\app\package.json'), 'metadata', MetadataProbe);
  finally
    StudioRelease(MetadataProbe, 'metadata', Failure);
    StudioRelease(EditorProbe, 'editor', Failure);
    StudioRelease(ExeProbe, 'executable', Failure);
  end;
  Result := Failure;
end;
