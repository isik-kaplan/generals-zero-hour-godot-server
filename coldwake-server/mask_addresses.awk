# nginx's error log writes whole addresses, and one may hold a key: a reset link's, a storage signature, a watch pass.
# Its first word is all that is kept, and nothing of the visitor's own address, as in the access log: Docker keeps a log
# by its size, not its age. What went wrong, and with which file, stays.
{
    said = ""
    line = $0
    while (match(line, /(request|upstream|referrer): "[^"]*/)) {
        said = said substr(line, 1, RSTART - 1)
        field = substr(line, RSTART, RLENGTH)
        line = substr(line, RSTART + RLENGTH)
        if (match(field, /^[a-z]+: "([A-Z]+ )?([a-z]+:\/\/[^\/]*)?\//)) {
            said = said substr(field, 1, RLENGTH)
            field = substr(field, RLENGTH + 1)
            match(field, /^[A-Za-z0-9_-]*/)
            said = said substr(field, 1, RLENGTH < 24 ? RLENGTH : 24)
        }
    }
    line = said line
    gsub(/client: [0-9a-fA-F.:]+/, "client: -", line)
    print line
    # Or it waits for more before it writes.
    fflush()
}
