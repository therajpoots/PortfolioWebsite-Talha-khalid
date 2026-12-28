// Fiduwave: two runs, one electrode. Data attribution is in alpha-data.json and the chapter footer.
import {
  AmbientLight, BoxGeometry, BufferGeometry, CanvasTexture, Color, DirectionalLight, Float32BufferAttribute,
  Group, Line, LineBasicMaterial, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera,
  PlaneGeometry, Scene, Sprite, SpriteMaterial, SRGBColorSpace, Vector3, DoubleSide, AdditiveBlending,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { loadTexture } from './geometry.js';
import { smooth, mix, clamp } from './track.js';
import data from './alpha-data.json';

const cream = 0xffecd2;
const sun = 0xff9955;
const cyan = 0x69e5d3;
const vec = (x,y,z) => new Vector3(x,y,z);

function part(group, geometry, material, x=0, y=0, z=0) {
  const piece = new Mesh(geometry, material);
  piece.position.set(x,y,z);
  group.add(piece);
  return piece;
}

function line(group, points, color, opacity=1) {
  const material = new LineBasicMaterial({color, transparent:true,opacity});
  const stroke = new Line(new BufferGeometry().setFromPoints(points),material);
  group.add(stroke);
  return stroke;
}

// A continuous luminous edge and a translucent skirt give each trace a physical depth.
function contour(group, count, width, color, weight, floor) {
  const col = new Color(color);
  const geom = new BufferGeometry();
  const vertices = new Float32BufferAttribute(new Float32Array(count*9),3);
  const colours = [];
  const indices = [];
  for (let i=0; i<count; i++) {
    colours.push(col.r,col.g,col.b,1, col.r,col.g,col.b,1, col.r,col.g,col.b,0);
    if (i+1<count) {
      const j=3*i;
      indices.push(j,j+1,j+3, j+1,j+4,j+3, j+1,j+2,j+4, j+2,j+5,j+4);
    }
  }
  geom.setAttribute('position',vertices);
  geom.setAttribute('color',new Float32BufferAttribute(colours,4));
  geom.setIndex(indices);

  // Fade the skirt below the lit edge.
  const surface = new MeshBasicMaterial({vertexColors:true, side:DoubleSide, transparent:true,
    blending:AdditiveBlending, depthWrite:false});
  surface.forceSinglePass=true;
  const mesh=part(group,geom,surface);
  mesh.frustumCulled=false;
  const tint = geom.attributes.color;
  for (let i=0; i<count; i++) tint.setW(3*i+1,0.19);
  function set(i,y) {
    const x=width*(i/(count-1)-0.5);
    vertices.setXYZ(3*i,x,y+weight,0);
    vertices.setXYZ(3*i+1,x,y-weight,0);
    vertices.setXYZ(3*i+2,x,floor,0);
  }
  return {mesh, set, update(){vertices.needsUpdate=true;}};
}

function tag(group,width,height) {
  const canvas=document.createElement('canvas');
  canvas.width=768;
  canvas.height=Math.round(768*height/width);
  const ctx=canvas.getContext('2d');
  const texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;
  const sprite = new Sprite(new SpriteMaterial({map:texture,depthTest:false,depthWrite:false}));
  sprite.scale.set(width,height,1);
  sprite.renderOrder=15;
  group.add(sprite);
  let last='';
  return (text,x,y,z,tone=cream)=>{
    sprite.position.set(x,y,z);
    sprite.visible=!!text;
    if (last===text) return;
    last=text;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='#'+new Color(tone).getHexString();
    ctx.font=`600 ${canvas.height*0.72}px monospace`;
    ctx.textBaseline='middle';
    ctx.textAlign='center';
    ctx.fillText(text,384,canvas.height*0.53,756);
    texture.needsUpdate=true;
  };
}

function workstation(texture) {
  const desk=new Group();
  const metal=new MeshStandardMaterial({color:0x888079,metalness:0.65,roughness:0.31});
  const dark=new MeshStandardMaterial({color:0x191920,metalness:0.32,roughness:0.46});
  function slab(w,h,d,r,mat,x,y,z) {
    return part(desk,new RoundedBoxGeometry(w,h,d,3,r),mat,x,y,z);
  }
  slab(11.38,6.84,0.45,0.21,metal,0,0,-0.24);
  slab(11.32,6.79,0.16,0.12,dark,0,0,-0.05);
  texture.colorSpace=SRGBColorSpace;
  texture.anisotropy=4;
  part(desk,new PlaneGeometry(11,6.36),new MeshBasicMaterial({map:texture}),0,0.05,0.045);
  slab(3.4,0.13,2.15,0.06,metal,0,-4.17,-0.3);
  slab(1.5,3.1,0.28,0.1,metal,0,-2.62,-0.57).rotation.x=-0.16;
  slab(0.13,0.03,0.025,0.01,new MeshBasicMaterial({color:cyan}),4.85,-3.26,0.05);
  // The spectrum node from this very screen, lifted above the graph as the camera approaches.
  const crop=texture.clone();
  crop.offset.set(376/900,1-423/520);
  crop.repeat.set(142/900,55/520);
  crop.needsUpdate=true;
  const node=new Group();
  desk.add(node);
  node.position.set(-0.035,-1.61,0.06);
  part(node,new BoxGeometry(1.75,0.69,0.055),new MeshStandardMaterial({color:0x9e82d9}),0,0,-0.03);
  part(node,new PlaneGeometry(1.74,0.677),new MeshBasicMaterial({map:crop}),0,0,0.002);
  return {desk,node};
}

export async function createFiduwave({light}) {
  const scene=new Scene();
  const camera=new PerspectiveCamera(32,1,0.1,120);
  const rig=new Group();
  scene.add(rig,new AmbientLight(0xd9d3ff,1.25));
  for (const [x,y,z,tone,power] of [[-5,7,2,0xffbb81,4],[7,3,-4,0x97cfff,6],[2,-4,5,0xffc088,1.5]]) {
    const spot=new DirectionalLight(tone,power);
    spot.position.set(x,y,z);
    scene.add(spot);
  }
  const {desk,node}=workstation(await loadTexture('/film/fiduwave.webp'));
  const waves=new Group();
  const range=new Group();
  rig.add(waves,desk,range);
  const traces=data.closed.waves.map((values,i)=>{
    const strip=contour(waves,320,15.4,i===0 ? sun : i%3 ? 0x5ac6b3 : 0x72b0bc,i===0?0.046:0.025,-0.74);
    strip.mesh.position.set(0,i===0 ? 0.22 : 0,-0.55*i);
    strip.mesh.material.opacity=i===0 ? 1 : 0.62;
    return {...strip, values};
  });
  const cursor=line(waves,[vec(0,-0.85,0.1),vec(0,0.85,0.1)],cream,0.8);
  const channel=tag(waves,light?5.5:3.2,light?0.86:0.44);
  channel('Oz  /  160 Hz',-5.25,-1.04,0.1,sun);
  const spectrum=data.closed.spectrum;
  const n=spectrum.length;
  const count=light?16:30;
  const slopes=Array.from({length:count},(_,i)=>{
    const edge=contour(range,n,14,i===0?cream:i<6?sun:0xe55d37,i===0?0.035:0.022,-0.05);
    edge.mesh.position.set(0,0,-i*6/count);
    edge.mesh.material.opacity=i===0?1:0.58;
    return edge;
  });
  for (const hz of [2,6,10,14,18,22,26,30]) {
    const x=(hz-16)*0.5;
    line(range,[vec(x,0,0),vec(x,0,-6)],hz===10?sun:0x785447,0.6);
    if ([2,10,18,26].includes(hz)) tag(range,light?2.65:1.58,light?0.72:0.42)(hz+' Hz',x,-0.48,0.12,hz===10?sun:cream);
  }
  const mark=tag(range,light?9.5:6.1,light?0.96:0.56);
  const peak=line(range,[vec(-3,0,0.06),vec(-3,5.3,0.06)],cream,0.58);
  let open=false;
  let blend=0;
  let previous=-1;
  let clock=0;
  const { closed }=data;
  const height = value => 3.75*Math.log1p(value/65)/Math.log1p(closed.spectrum[32]/65);
  return {
    scene,camera,
    setEyes(value) { open=value; },
    plan({at}) { return [0.1,0.37,0.64,0.89].map(t=>at('fiduwave',t)); },
    isOn: ({at,head})=>head>at('fiduwave',-0.6) && head<at('fiduwave',1.55),
    draw({at,span,head,state,view,show,delta,calm}) {
      if (state.playing) clock+=delta;
      const p=clamp((head-at('fiduwave',0))/span('fiduwave'));
      const arrival=smooth(at('fiduwave',-0.55),at('fiduwave',0),head);
      const exit=smooth(at('fiduwave',1.04),at('fiduwave',1.55),head);
      const focus=smooth(0.17,0.32,p);
      const pass=smooth(0.365,0.495,p);
      const rise=smooth(0.46,0.59,p);
      const aspect=view.width/view.height;
      const phone=aspect<=1 && view.width<=899;
      const short=view.height<520 && !phone;
      const room=phone ? 0.94 : 1.0;
      const h=phone ? Math.max(23,17/aspect) : short ? 28 : Math.max(16.6,19/aspect);
      const distance=0.5*h/Math.tan(Math.PI*camera.fov/360);
      camera.aspect=aspect;
      camera.setViewOffset(view.width,view.height,0,view.height*(phone?0.142:short?0.055:0.062),view.width,view.height);
      camera.position.set(0,0,distance);
      camera.lookAt(0,0,0);
      rig.scale.setScalar(Math.max(0.0001,arrival*(1-exit)*room));
      rig.rotation.y=0.06*state.leanX+state.turn*0.004;
      rig.rotation.x=0.03*state.leanY;
      waves.visible=focus<0.99;
      if (waves.visible) {
        waves.rotation.set((phone?0.76:0.42)+0.16*p, -0.34+p*1.85, -0.08+0.08*focus);
        waves.position.set(-0.3,(phone?-2.6:-1.6)-focus*3,1.45-focus*9);
        waves.scale.setScalar((1-focus)*(phone ? 1.02:1.32));
        const index=Math.round(160-160*Math.cos(clock*0.24+5*p));
        for (const trace of traces) {
          for(let k=0;k<320;k++) trace.set(k,trace.values[k+index]/125);
          trace.update();
        }
        cursor.position.x=6.8*Math.sin(0.55*clock+3*p);
      }
      desk.visible=focus>0.015 && p<0.51;
      if (desk.visible) {
        const size=focus*(1-smooth(0.462,0.51,p));
        desk.scale.setScalar(size*(phone?1.25:1.07)*(1+0.38*pass));
        desk.rotation.set(-0.08,0.6-0.86*smooth(0.23,0.47,p)+0.055*Math.sin(clock*0.7),0.015);
        desk.position.set(0,0.26+pass*1.42,0);
        node.position.z=0.065+1.15*pass;
        node.scale.setScalar(1+0.84*pass);
      }
      range.visible=rise>0.001;
      if (range.visible) {
        const goal=open ? 1:0;
        blend=calm || !state.playing ? goal : mix(blend,goal,1-Math.exp(-delta*7));
        if (Math.abs(blend-goal)<0.002) blend=goal;
        range.rotation.set(phone?0.54:0.27, -0.43+0.39*smooth(0.51,0.72,p),0);
        range.position.set(0,phone?-3.5:-2.5,1.65);
        range.scale.setScalar(rise*(phone?1.03:1.18));
        if (previous!==blend) {
          slopes.forEach((edge,i)=>{
            const frame = (i-1)*(light?2:1);
            const a = i ? data.closed.frames[frame] : spectrum;
            const b = i ? data.open.frames[frame] : data.open.spectrum;
            for (let k=0;k<n;k++) edge.set(k,height(mix(a[k],b[k],blend)));
            edge.mesh.material.color.set(0xffffff).lerp(new Color(0x42ffd4),blend);
            edge.update();
          });
          previous=blend;
        }
        const y=height(mix(spectrum[32],data.open.spectrum[32],blend));
        peak.scale.y=(y+0.48)/5.3;
        mark(open?'OPEN  /  32 µV²/Hz':'CLOSED  /  2307 µV²/Hz',phone?1.5:2.7,phone?6.4:4.97,0.1,open?cyan:cream);
      }
      show(scene,camera);
    },
  };
}
