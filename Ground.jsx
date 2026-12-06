import React,{useEffect,useRef} from 'react'

// A locally drawn ground illustration. Player marks are decorative, never live positions.
export default function Ground(){
  const ref=useRef(null)
  useEffect(()=>{
    const canvas=ref.current,c=canvas.getContext('2d')
    function draw(){
      const w=800,h=345
      canvas.width=w*2; canvas.height=h*2
      c.scale(2,2)
      let seed=1707
      const rand=()=>((seed=seed*16807%2147483647)/2147483647)
      const ellipse=(x,y,rx,ry,fill,stroke,line=1)=>{
        c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*Math.PI)
        if(fill){c.fillStyle=fill;c.fill()}
        if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke()}
      }
      const line=(x,y,x1,y1,color,width=1)=>{
        c.beginPath();c.moveTo(x,y);c.lineTo(x1,y1);c.strokeStyle=color;c.lineWidth=width;c.stroke()
      }
      // Floodlights and scalloped stands, inked like a vintage match programme.
      for(const [x,y,lean] of [[83,54,18],[733,46,-16],[248,88,9],[564,82,-8]]){
        line(x,y,x+lean,y+105,'#96ae8e',2);line(x+4,y,x+lean+8,y+104,'#547569',2)
        for(let j=0;j<7;j++) line(x+lean*j/7,y+j*15,x+4+lean*(j+1)/7,y+(j+1)*15,'#688779')
        c.save();c.translate(x,y);c.rotate(lean>0?-.15:.15)
        let g=c.createRadialGradient(0,0,1,0,0,60);g.addColorStop(0,'#d5e9a922');g.addColorStop(1,'#d5e9a900')
        c.fillStyle=g;c.fillRect(-60,-60,120,120)
        c.fillStyle='#a9bda1';c.fillRect(-17,-4,35,9)
        for(let a=-14;a<17;a+=5)for(let b=-2;b<5;b+=4){c.fillStyle='#e4ecc5';c.fillRect(a,b,3,2)}
        c.restore()
      }
      ellipse(400,234,480,126,'#192e2c','#769382',2)
      for(let i=0;i<10;i++) ellipse(400,231,473-i*2.5,121-i*2.4,null,i%3===0?'#6d8577':'#344d45')
      for(let i=0;i<6700;i++){
        const a=rand()*Math.PI*2,t=rand()
        const x=400+Math.cos(a)*(449+t*25),y=231+Math.sin(a)*(96+t*25)
        c.fillStyle=['#9baf96','#80998a','#516b60','#cfba90','#3b5348'][i%5];c.fillRect(x,y,1.6,1.2)
      }
      ellipse(400,232,445,93,'#426a4b','#cbd3a1',1.8)
      c.save();c.clip()
      for(let i=-3;i<15;i++){
        c.beginPath();c.moveTo(i*86,128);c.lineTo(i*86+43,128);c.lineTo(i*86-78,345);c.lineTo(i*86-121,345)
        c.closePath();c.fillStyle='#527b51';c.fill()
      }
      for(let i=0;i<8500;i++){c.fillStyle=i%2?'#c4d49a18':'#183b2d20';c.fillRect(rand()*800,139+rand()*190,2,1)}
      c.restore()
      ellipse(400,232,420,84,null,'#d8ddab',1.2)
      c.setLineDash([3,5]);ellipse(400,228,155,33,null,'#c7cea3');c.setLineDash([])
      c.save();c.transform(1,0,-.72,.58,400,227)
      c.fillStyle='#bcb185';c.fillRect(-12,-39,24,78)
      for(const yy of [-31,31]){line(-16,yy,16,yy,'#eceaca',1.7);line(-8,yy-4,-8,yy+4,'#e7dec1');line(8,yy-4,8,yy+4,'#e7dec1')}
      c.restore()
      for(const [x,y] of [[374,245],[422,211],[425,204],[435,202],[392,264],[570,234],[274,214],[184,248],[525,168],[613,277],[308,288],[370,174],[119,211]]){
        ellipse(x+1.5,y+1,4,1.4,'#263e2b')
        line(x,y,x,y-4,'#e2d8b9',2);ellipse(x,y-5.4,1.2,1.2,'#ecb18e')
      }
    }
    draw()
  },[])
  return <canvas className="ground" ref={ref} aria-hidden="true"/>
}

