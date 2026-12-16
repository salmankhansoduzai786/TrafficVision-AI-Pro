"""Educational city network: BFS, DFS and A* with congestion-adjusted distance."""
from collections import deque
import heapq, math

NODES = {"North Gate":(1,5),"University":(4,5),"Market":(7,5),"City Centre":(4,3),
         "Railway":(1,2),"Hospital":(7,2),"Airport":(9,4),"South Gate":(4,0)}
EDGES = [
    ("North Gate","University",1.1),("North Gate","Railway",1.1),("University","Market",1.55),
    ("University","City Centre",1.1),("Market","Hospital",1.4),("Market","Airport",1.05),
    ("Railway","City Centre",1.35),("Railway","South Gate",1.05),("City Centre","South Gate",1.2),
    ("City Centre","Hospital",1.65),("Hospital","Airport",1.05),("Hospital","South Gate",1.2)]
def distance(a,b):
    return math.dist(NODES[a],NODES[b])

def graph(multiplier=1):
    g={n:{} for n in NODES}
    for a,b,f in EDGES:
        w=distance(a,b)*(1+(f-1)*multiplier)
        g[a][b]=g[b][a]=w
    return g

def bfs(g,start,end):
    q=deque([[start]]); seen={start}
    while q:
        path=q.popleft(); node=path[-1]
        if node==end: return path
        for n in g[node]:
            if n not in seen:
                seen.add(n); q.append(path+[n])
    return []

def dfs(g,start,end):
    stack=[[start]]; seen=set()
    while stack:
        path=stack.pop(); node=path[-1]
        if node in seen: continue
        seen.add(node)
        if node==end: return path
        stack.extend(path+[n] for n in reversed(list(g[node])) if n not in seen)
    return []

def astar(g,start,end):
    q=[(distance(start,end),0,start,[start])]; best={start:0}
    while q:
        _,cost,node,path=heapq.heappop(q)
        if cost>best[node]: continue
        if node==end: return path
        for n,w in g[node].items():
            new=cost+w
            if new<best.get(n,math.inf):
                best[n]=new; heapq.heappush(q,(new+distance(n,end),new,n,path+[n]))
    return []

def plan_routes(start,end,multiplier=1):
    g=graph(multiplier)
    out={}
    for name,fn in [("BFS",bfs),("DFS",dfs),("A*",astar)]:
        p=fn(g,start,end)
        out[name]={"path":p,"distance":round(sum(distance(a,b) for a,b in zip(p,p[1:])),2),
                   "cost":round(sum(g[a][b] for a,b in zip(p,p[1:])),2),"hops":max(0,len(p)-1)}
    return {"routes":out,"nodes":NODES,"edges":[{"a":a,"b":b,"cost":round(g[a][b],2),"factor":f} for a,b,f in EDGES]}
