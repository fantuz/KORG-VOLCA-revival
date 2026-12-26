[Code]
var
  StudioFinalPass: Boolean;
  StudioInitialFiles: Integer;

// Keep the exclusive read check. Capture the Windows error before any retry.
// Only the three fixed roles and numeric results go into Studio's log markers.
// The hosted Inno 6 compiler emits a 32-bit Setup, even for an x64 payload.
function StudioOpen(FileName: String; Access, Sharing: Cardinal; Security: Integer;
                    Disposition, Flags: Cardinal; TemplateFile: Integer): Integer;
  external 'CreateFileW@kernel32.dll stdcall setuponly';
function StudioClose(Handle: Integer): Boolean;
  external 'CloseHandle@kernel32.dll stdcall setuponly';

procedure StudioReport(Role, State: String; Attempt, Code: Integer);
var
  Prefix: String;
begin
  if StudioFinalPass then
    Prefix := 'Studio final: '
  else
    Prefix := 'Studio probe: ';
  Log(Prefix + Role + ' ' + State + ' ' + IntToStr(Attempt) + ' ' + IntToStr(Code));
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
    Result := 'The Studio ' + Role + ' file is in use. Close Studio and other apps using it. Wait a few seconds before trying again.';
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

function StudioInspect(FinalPass: Boolean): String;
var
  ExeProbe, EditorProbe, MetadataProbe, FilesFound: Integer;
  Failure: String;
begin
  StudioFinalPass := FinalPass;
  ExeProbe := -1;
  EditorProbe := -1;
  MetadataProbe := -1;
  try
    Failure := StudioCheck(ExpandConstant('{app}\VolcaRevivalStudio.exe'), 'executable', ExeProbe);
    if Failure = '' then
      Failure := StudioCheck(ExpandConstant('{app}\resources\app\studio.html'), 'editor', EditorProbe);
    if Failure = '' then
      Failure := StudioCheck(ExpandConstant('{app}\resources\app\package.json'), 'metadata', MetadataProbe);
    if Failure = '' then
    begin
      FilesFound := 0;
      if ExeProbe <> -1 then FilesFound := FilesFound + 1;
      if EditorProbe <> -1 then FilesFound := FilesFound + 2;
      if MetadataProbe <> -1 then FilesFound := FilesFound + 4;
      if not FinalPass then
        StudioInitialFiles := FilesFound
      else if StudioInitialFiles <> FilesFound then
      begin
        Log('Studio setup guard: destination changed');
        Failure := 'The Studio installation changed during setup. Check the folder and try again.';
      end;
    end;
  finally
    StudioRelease(MetadataProbe, 'metadata', Failure);
    StudioRelease(EditorProbe, 'editor', Failure);
    StudioRelease(ExeProbe, 'executable', Failure);
  end;
  Result := Failure;
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  Result := StudioInspect(False);
end;

// A late reader can still arrive while the installer replaces files. Mark
// the actual copy boundaries without parsing localized errors or logging paths.
function StudioFileRole: String;
var
  Name: String;
begin
  Name := CurrentFilename;
  Result := '';
  if (CompareText(Name, '{app}\VolcaRevivalStudio.exe') = 0) or
     (CompareText(Name, ExpandConstant('{app}\VolcaRevivalStudio.exe')) = 0) then
    Result := 'executable'
  else if (CompareText(Name, '{app}\resources\app\studio.html') = 0) or
          (CompareText(Name, ExpandConstant('{app}\resources\app\studio.html')) = 0) then
    Result := 'editor'
  else if (CompareText(Name, '{app}\resources\app\package.json') = 0) or
          (CompareText(Name, ExpandConstant('{app}\resources\app\package.json')) = 0) then
    Result := 'metadata';
end;

procedure StudioBeginFile;
var
  Role: String;
begin
  Role := StudioFileRole;
  if Role <> '' then Log('Studio file: ' + Role + ' begin');
end;

procedure StudioEndFile;
var
  Role: String;
begin
  Role := StudioFileRole;
  if Role <> '' then Log('Studio file: ' + Role + ' complete');
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  Failure: String;
begin
  if CurStep <> ssInstall then Exit;
  // PrepareToInstall runs before Inno checks for other applications. A new
  // reader can arrive after that pass. Stop before starting file writes.
  Failure := StudioInspect(True);
  if Failure <> '' then
  begin
    SuppressibleMsgBox(Failure, mbError, MB_OK, IDOK);
    Abort;
  end;
end;
