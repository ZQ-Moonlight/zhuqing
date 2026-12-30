const graph=document.querySelector(".fusion-study");
if(graph) {
    const nodes=Array.from(graph.querySelectorAll("[data-node]"));
    const wires=Array.from(graph.querySelectorAll("path[data-from]"));
    const scroller=graph.querySelector(".fusion-scroll");
    const notes=graph.querySelectorAll(".fusion-note p");
    const selected=()=>nodes.find(n=>n.getAttribute("aria-pressed")==="true");
    function highlight(node){
        const id=node?.dataset.node;
        for(const wire of wires) wire.toggleAttribute("data-connected",!!id&&(id===wire.dataset.from||id===wire.dataset.to));
    }
    for(const node of nodes){
        node.addEventListener("pointerenter",e=>{if(e.pointerType==="mouse")highlight(node)});
        node.addEventListener("pointerleave",()=>highlight(selected()));
        {
            node.addEventListener("focus",()=>highlight(node));
            node.addEventListener("blur",()=>highlight(selected()));
        }
    }
    const dialog=graph.querySelector(".fusion-dialog");
    graph.querySelector(".fusion-capture").addEventListener("click",()=>dialog.showModal());
    dialog.querySelector("button").addEventListener("click",()=>dialog.close());
    dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close()});
    nodes.forEach((node,i)=>node.addEventListener("click",()=>{
        nodes.forEach((n,j)=>{n.setAttribute("aria-pressed",String(i===j));notes[j].hidden=i!==j;});
        highlight(node);
        if(scroller.scrollWidth>scroller.clientWidth) scroller.scrollLeft=node.offsetLeft-scroller.clientWidth/2;
    }));
    highlight(selected());
}
