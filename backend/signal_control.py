"""Educational four-way traffic signal simulator. Never controls a real signal."""
DIRECTIONS = ["North","East","South","West"]

def smart_signal(queues, cycle=100):
    if len(queues)!=4 or any(x<0 for x in queues) or cycle<64:
        raise ValueError("Four non-negative queues and a cycle of at least 64 seconds required")
    clearance = 4  # simulated amber/all-red allowance per phase
    minimum = 12
    extra = cycle - 4*(minimum+clearance)
    weights = [q+1 for q in queues]
    raw = [extra*w/sum(weights) for w in weights]
    green = [minimum+int(x) for x in raw]
    for i in sorted(range(4),key=lambda i:raw[i]-int(raw[i]),reverse=True)[:extra-sum(int(x) for x in raw)]:
        green[i]+=1
    return {"phases":[{"direction":d,"queue":q,"green":g,"clearance":clearance} for d,q,g in zip(DIRECTIONS,queues,green)],
            "cycle":cycle,"priority":DIRECTIONS[max(range(4),key=lambda i:queues[i])]}
