[Code]
// Open existing files read-only and deny sharing for the duration of the
// probe. Let short-lived readers finish before asking the user to retry.
function StudioCanOpen(const FileName: String): Boolean;
var
  Attempt: Integer;
  Probe: TFileStream;
begin
  Result := True;
  if not FileExists(FileName) then Exit;
  for Attempt := 1 to 5 do
  begin
    try
      // Delphi stream mode fmOpenRead ($0000) or fmShareExclusive ($0010).
      Probe := TFileStream.Create(FileName, $0010);
      Probe.Free;
      Exit;
    except
      if Attempt < 5 then Sleep(150);
    end;
  end;
  Result := False;
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  Result := '';
  if not StudioCanOpen(ExpandConstant('{app}\VolcaRevivalStudio.exe')) or
     not StudioCanOpen(ExpandConstant('{app}\resources\app\studio.html')) or
     not StudioCanOpen(ExpandConstant('{app}\resources\app\package.json')) then
  begin
    Log('Studio setup guard: busy destination');
    Result := 'Setup needs access to the existing Studio files. Close Studio and any other app using these files, check folder permissions and try again.';
  end;
end;
