-- Run as a ReaScript with the generated public Night Transit fixture active.
-- Inspect only. Do not play, save the project or change REAPER preferences.
local r = reaper
local project, path = r.EnumProjects(-1, "")
local dir = path:gsub("\\", "/"):match("^(.*[/])session%.rpp$")
assert(dir and r.file_exists(dir.."session.zip") and r.file_exists(dir.."cues.csv"),
       "Open the extracted workstation/host.cjs fixture first")
local output = dir.."host-reaper-"..os.time()..".txt"
assert(not r.file_exists(output), "A report with that name already exists")
local report = assert(io.open(output, "w"))
local function log(format, ...)
    report:write(string.format(format, ...), "\n")
    report:flush()
end

local rate, frames, block = 44100, 251370, 4096
local buffer = r.new_array(block*2)
local function check_track(index)
    local track = r.GetTrack(project, index-1)
    assert(r.CountTrackMediaItems(track) == 1, "Expected one item per track")
    local item = r.GetTrackMediaItem(track, 0)
    local take = assert(r.GetActiveTake(item))
    local source = r.GetMediaItemTake_Source(take)
    local file = r.GetMediaSourceFileName(source):gsub("\\", "/")
    local _, name = r.GetTrackName(track)
    local expected = string.format("%02d-%s.wav", index, (name:gsub(" ", "-")))
    assert(file == dir..expected, "Wrong media file on track "..index)
    local function frame(seconds) return math.floor(seconds*rate + 0.5) end
    local length, beats = r.GetMediaSourceLength(source)
    assert(not beats and frame(length) == frames)
    assert(r.GetMediaSourceNumChannels(source) == 2 and r.GetMediaSourceSampleRate(source) == rate)
    assert(frame(r.GetMediaItemInfo_Value(item, "D_POSITION")) == 0)
    assert(frame(r.GetMediaItemInfo_Value(item, "D_LENGTH")) == frames)
    assert(frame(r.GetMediaItemTakeInfo_Value(take, "D_STARTOFFS")) == 0)
    assert(r.GetMediaItemTakeInfo_Value(take, "D_PLAYRATE") == 1)
    local accessor = assert(r.CreateTakeAudioAccessor(take))
    local peak, tail = 0, 0
    for start = 0, frames-1, block do
        local count = math.min(block, frames-start)
        local status = r.GetAudioAccessorSamples(accessor, rate, 2, start/rate, count, buffer)
        if status < 0 then
            r.DestroyAudioAccessor(accessor)
            error("Cannot read take on track "..index)
        elseif status == 1 then
            for i = 1, count*2 do
                local x = math.abs(buffer[i])
                peak = math.max(x, peak)
                if (i-1) >= 2*(frames-rate-start) then tail = math.max(x, tail) end
            end
        end
    end
    r.DestroyAudioAccessor(accessor)
    log("Track %02d peak %.7f release %.7f", index, peak, tail)
    local silent = index == 2 or index == 19 or index == 22
    assert((peak == 0) == silent, "Unexpected audio or silence on track "..index)
    return tail
end

local function check()
    log("REAPER %s", r.GetAppVersion())
    assert(r.CountTracks(project) == 23, "Wrong number of tracks")
    local _, markers, regions = r.CountProjectMarkers(project)
    assert(markers == 3 and regions == 0, "Expected three scene markers")
    for i, at in ipairs({0, 1.3, 2.7}) do
        local ok, region, t, _, name = r.EnumProjectMarkers3(project, i-1)
        assert(ok > 0 and not region and name == "Scene "..string.char(64+i))
        assert(math.abs(t-at)*rate < 0.5, "Scene marker moved")
    end
    local count = r.CountTempoTimeSigMarkers(project)
    log("Host tempo markers: %d", count)
    for i = 0, count-1 do
        local found, t, measure, beat, bpm, n, d, linear = r.GetTempoTimeSigMarker(project, i)
        assert(found)
        log("Point %d at %.6fs, measure %d beat %.6f, %.6f BPM, signature %d/%d, linear %s",
            i, t, measure, beat, bpm, n, d, tostring(linear))
        assert(not linear, "Unexpected tempo ramp")
    end
    local correct = true
    for _, point in ipairs({{0,3,4,100,0}, {0.3,3,4,150,0.5}, {1.3,7,8,150,3}, {2.7,4,4,120,6.5}, {4.7,4,4,120,10.5}}) do
        local t = point[1]
        local n, d, bpm = r.TimeMap_GetTimeSigAtTime(project, t+0.00001)
        local qn = r.TimeMap2_timeToQN(project, t)
        log("At %.3fs  %d/%d  %.3f BPM  %.6f quarter notes", t, n, d, bpm, qn)
        correct = correct and n == point[2] and d == point[3] and math.abs(bpm-point[4]) < 0.001
                  and math.abs(qn-point[5]) < 0.00001
    end
    local tail = 0
    for index = 1, 23 do tail = math.max(tail, check_track(index)) end
    assert(tail > 0.002, "Missing final release")
    assert(correct and count == 4, "Meter, tempo or beat position mismatch")
    log("PASS  23 stereo sources at zero, 3 silent parts, 3 markers, 4 timing points, release present")
end

-- A command-line script can start before REAPER has initialized its time map.
-- Inspect the same project again after the startup event loop gets control.
local n, d, bpm = r.TimeMap_GetTimeSigAtTime(project, 0.00001)
log("Initial query: %d/%d, %.3f BPM", n, d, bpm)
local start = r.time_precise()
local function ready()
    if r.time_precise() - start < 1 then return r.defer(ready) end
    local ok, err = pcall(check)
    if not ok then log("FAIL  %s", tostring(err):match("[^/\\]*$")) end
    report:close()
end
r.defer(ready)
