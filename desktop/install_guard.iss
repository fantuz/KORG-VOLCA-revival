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

function StudioCheck(FileName, Role: String): String;
var
  Attempt, Code: Integer;
  Probe: Integer;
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
      if StudioClose(Probe) then
      begin
        StudioReport(Role, 'ready', Attempt, 0);
        Exit;
      end;
      Code := DLLGetLastError;
      StudioReport(Role, 'close-failed', Attempt, Code);
      Result := 'Setup could not release the Studio ' + Role + ' check. Windows error ' + IntToStr(Code) + '.';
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

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  Result := StudioCheck(ExpandConstant('{app}\VolcaRevivalStudio.exe'), 'executable');
  if Result = '' then
    Result := StudioCheck(ExpandConstant('{app}\resources\app\studio.html'), 'editor');
  if Result = '' then
    Result := StudioCheck(ExpandConstant('{app}\resources\app\package.json'), 'metadata');
end;
