// Text to QR code (ISO/IEC 18004): byte mode, UTF-8, versions 1 to 40. No libraries, nothing leaves the page.
const QR=(()=>{
  // Error correction level by index L, M, Q, H: the format bits, then per version 1..40.
  const FORMAT=[1,0,3,2];
  const ECC=[ // correction bytes per block
    [7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28,28,28,30,30,26,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30],
    [10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28],
    [13,22,18,26,18,24,18,22,20,24,28,26,24,20,30,24,28,28,26,30,28,30,30,30,30,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30],
    [17,28,22,16,22,28,26,26,24,28,24,28,22,24,24,30,28,28,26,28,30,24,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30]];
  const BLOCKS=[
    [1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6,7,8,8,9,9,10,12,12,12,13,14,15,16,17,18,19,19,20,21,22,24,25],
    [1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49],
    [1,1,2,2,4,4,6,6,8,8,8,10,12,16,12,17,16,18,21,20,23,23,25,27,29,34,34,35,38,40,43,45,48,51,53,56,59,62,65,68],
    [1,1,2,4,4,4,5,6,8,8,11,11,16,16,18,16,19,21,25,25,25,34,30,32,35,37,40,42,45,48,51,54,57,60,63,66,70,74,77,81]];
  const MASKS=[
    (r,c)=>(r+c)%2===0, r=>r%2===0, (r,c)=>c%3===0, (r,c)=>(r+c)%3===0,
    (r,c)=>((r>>1)+Math.floor(c/3))%2===0, (r,c)=>r*c%2+r*c%3===0,
    (r,c)=>(r*c%2+r*c%3)%2===0, (r,c)=>((r+c)%2+r*c%3)%2===0];

  // Bytes a version can hold in all, data and correction together.
  function rawBytes(v){
    let bits=(16*v+128)*v+64;
    if(v>1){const n=Math.floor(v/7)+2;bits-=(25*n-10)*n-55;if(v>6)bits-=36}
    return bits>>3;
  }
  const dataBytes=(v,l)=>rawBytes(v)-ECC[l][v-1]*BLOCKS[l][v-1];
  const fits=(n,v,l)=>4+(v<10?8:16)+n*8<=dataBytes(v,l)*8;

  function gfMul(a,b){let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>7)*0x11d);z^=((b>>i)&1)*a}return z}
  function generator(n){
    const g=new Array(n).fill(0);g[n-1]=1;let root=1;
    for(let i=0;i<n;i++){for(let j=0;j<n;j++){g[j]=gfMul(g[j],root);if(j+1<n)g[j]^=g[j+1]}root=gfMul(root,2)}
    return g;
  }
  function correction(data,g){
    const r=new Array(g.length).fill(0);
    for(const b of data){const f=b^r.shift();r.push(0);g.forEach((c,i)=>{r[i]^=gfMul(c,f)})}
    return r;
  }

  function codewords(bytes,v,l){
    const cap=dataBytes(v,l),bits=[];
    const put=(x,n)=>{for(let i=n-1;i>=0;i--)bits.push((x>>i)&1)};
    put(4,4);put(bytes.length,v<10?8:16);for(const b of bytes)put(b,8);
    put(0,Math.min(4,cap*8-bits.length));while(bits.length%8)bits.push(0);
    const data=[];for(let i=0;i<bits.length;i+=8)data.push(parseInt(bits.slice(i,i+8).join(''),2));
    for(let p=0xec;data.length<cap;p^=0xec^0x11)data.push(p);
    // Split into blocks (short ones first), add correction bytes, interleave.
    const n=BLOCKS[l][v-1],e=ECC[l][v-1],raw=rawBytes(v),shortBlocks=n-raw%n,shortLen=Math.floor(raw/n)-e;
    const g=generator(e),blocks=[];let k=0;
    for(let i=0;i<n;i++){const d=data.slice(k,k+=shortLen+(i<shortBlocks?0:1));blocks.push([d,correction(d,g)])}
    const out=[];
    for(let i=0;i<=shortLen;i++)for(const [d] of blocks)if(i<d.length)out.push(d[i]);
    for(let i=0;i<e;i++)for(const [,c] of blocks)out.push(c[i]);
    return out;
  }

  function alignment(v){
    if(v===1)return[];
    const n=Math.floor(v/7)+2,step=v===32?26:Math.ceil((v*4+4)/(n*2-2))*2,out=[6];
    for(let p=v*4+10;out.length<n;p-=step)out.splice(1,0,p);
    return out;
  }

  function build(bytes,v,l,forced){
    const size=v*4+17,m=[],fixed=[];
    for(let i=0;i<size;i++){m.push(new Array(size).fill(false));fixed.push(new Array(size).fill(false))}
    const set=(r,c,on)=>{m[r][c]=!!on;fixed[r][c]=true};
    for(let i=0;i<size;i++){set(6,i,i%2===0);set(i,6,i%2===0)}
    for(const [r,c] of [[3,3],[3,size-4],[size-4,3]])
      for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){
        const d=Math.max(Math.abs(x),Math.abs(y)),rr=r+y,cc=c+x;
        if(rr>=0&&rr<size&&cc>=0&&cc<size)set(rr,cc,d!==2&&d!==4);
      }
    const al=alignment(v),last=al.length-1;
    al.forEach((r,i)=>al.forEach((c,j)=>{
      if((i===0&&j===0)||(i===0&&j===last)||(i===last&&j===0))return;
      for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++)set(r+y,c+x,Math.max(Math.abs(x),Math.abs(y))!==1);
    }));
    const format=mask=>{
      const d=FORMAT[l]<<3|mask;let rem=d;
      for(let i=0;i<10;i++)rem=(rem<<1)^((rem>>9)*0x537);
      const b=(d<<10|rem)^0x5412,bit=i=>(b>>i)&1;
      for(let i=0;i<=5;i++)set(i,8,bit(i));
      set(7,8,bit(6));set(8,8,bit(7));set(8,7,bit(8));
      for(let i=9;i<15;i++)set(8,14-i,bit(i));
      for(let i=0;i<8;i++)set(8,size-1-i,bit(i));
      for(let i=8;i<15;i++)set(size-15+i,8,bit(i));
      set(size-8,8,true);
    };
    format(0);
    if(v>6){
      let rem=v;for(let i=0;i<12;i++)rem=(rem<<1)^((rem>>11)*0x1f25);
      const b=v<<12|rem;
      for(let i=0;i<18;i++){const a=size-11+i%3,z=Math.floor(i/3);set(a,z,(b>>i)&1);set(z,a,(b>>i)&1)}
    }
    const cw=codewords(bytes,v,l);let k=0;
    for(let right=size-1;right>0;right-=2){
      if(right===6)right=5;
      for(let t=0;t<size;t++)for(let j=0;j<2;j++){
        const c=right-j,up=((right+1)&2)===0,r=up?size-1-t:t;
        if(!fixed[r][c]&&k<cw.length*8){m[r][c]=((cw[k>>3]>>(7-(k&7)))&1)===1;k++}
      }
    }
    const flip=i=>{for(let r=0;r<size;r++)for(let c=0;c<size;c++)if(!fixed[r][c]&&MASKS[i](r,c))m[r][c]=!m[r][c]};
    let best=forced;
    if(best===undefined){
      let low=Infinity;
      for(let i=0;i<8;i++){flip(i);format(i);const p=penalty(m);if(p<low){low=p;best=i}flip(i)}
    }
    flip(best);format(best);
    return m;
  }

  // The spec's four penalty rules: runs, 2x2 blocks, finder lookalikes, dark/light balance.
  function penalty(m){
    const n=m.length;let p=0,dark=0;
    const line=get=>{
      let run=1,h=0;
      for(let i=0;i<n;i++){
        const b=get(i)?1:0;
        if(i&&get(i)===get(i-1)){run++;if(run===5)p+=3;else if(run>5)p++}else run=1;
        h=((h<<1)|b)&0x7ff;
        if(i>=10&&(h===0x5d0||h===0x05d))p+=40;
      }
    };
    for(let i=0;i<n;i++){line(j=>m[i][j]);line(j=>m[j][i])}
    for(let r=0;r<n;r++)for(let c=0;c<n;c++){
      if(m[r][c])dark++;
      if(r&&c&&m[r][c]===m[r-1][c]&&m[r][c]===m[r][c-1]&&m[r][c]===m[r-1][c-1])p+=3;
    }
    return p+Math.floor(Math.abs(dark*20-n*n*10)/(n*n))*10;
  }

  // Returns rows of booleans (true is dark), or null when the text is too long for any QR code.
  function make(text){
    const bytes=new TextEncoder().encode(text),smallest=l=>{for(let v=1;v<=40;v++)if(fits(bytes.length,v,l))return v;return 0};
    let l=1,v=smallest(1);
    if(!v){l=0;v=smallest(0)}
    if(!v)return null;
    while(l<3&&fits(bytes.length,v,l+1))l++; // sturdier for free, when it does not make the code bigger
    return build(bytes,v,l);
  }
  return{make,build,fits};
})();
if(typeof module!=='undefined')module.exports=QR;
