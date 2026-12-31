# Performance

Measure before and after a change with the same bench, on the same machine: the figures below compare two versions,
they do not promise a speed.

## Gateway

```sh
cd gateway && bun run bench                          # everything, about 10 s
bun run bench --only messages,stream --json out.json
bun run bench --scale 10                             # ten times the data, to see what grows
```

`gateway/bench/gateway.ts` starts the real server on a temporary home filled with 10 bots, 200 conversations,
6,000 messages and 1,200 events, with a fake agent. For each request an app makes: the median and the slowest 5 %,
the size on the wire and the size of the JSON. « Held already » is the same request with the `ETag` of the last
answer. The stream sends 600 pieces of text to three connected apps and checks that each receives all of it.

What the user waits for is mostly the agent: `GET /api/metrics/latency` ([protocol.md](protocol.md)) has the real
times from the message to the first sign and to the first words.
