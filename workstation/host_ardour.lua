-- Run inside ardour8-lua on a fresh runner. The session uses the dummy backend.
assert(create_session(arg[1], "Studio", 44100))
local mem = ARDOUR.DSP.DspShm(8192)
local buf = mem:to_float(0)
local samples = buf:array()
for n = 2, #arg do
    local channels = ARDOUR.Readable.load(Session, arg[n])
    assert(channels:size() == 2, "Expected two channels")
    for ch = 0, 1 do
        local source = channels:at(ch)
        local length = source:readable_length()
        local peak, weighted = 0, 0
        for start = 0, length-1, 8192 do
            local count = math.min(8192, length-start)
            assert(source:read(buf, start, count, 0) == count, "Short read")
            for i = 1, count do
                local x = math.floor(samples[i]*32768 + 0.5)
                peak = math.max(peak, math.abs(x))
                weighted = weighted + (start+i)*x
            end
        end
        print(string.format("PCM %d %d %d %d %d", n-1, ch, length, peak, weighted))
    end
end
collectgarbage()
