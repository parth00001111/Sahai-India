import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export function mountRobot(host) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.setClearColor(0, 0)
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, 0.1, 30)
  camera.position.set(0, 0.4, 8)
  camera.lookAt(0, 0, 0)
  const bot = new THREE.Group()
  scene.add(bot)
  const head = new THREE.Group()
  head.position.y = 0.57
  bot.add(head)
  const materials = Object.fromEntries(Object.entries({
    porcelain: '#f3f7ec', teal: '#007c7a', glass: '#102c3c', amber: '#ff9d38', eye: '#9bffee',
  }).map(([name, color]) => [name, new THREE.MeshStandardMaterial({
    color, roughness: name === 'glass' ? 0.18 : 0.38, metalness: 0.12,
    ...(name === 'eye' && { emissive: '#46c6b2', emissiveIntensity: 0.55 }),
  })]))
  function part(parent, shape, material, x, y, z) {
    const mesh = new THREE.Mesh(shape, materials[material])
    mesh.position.set(x,y,z)
    parent.add(mesh)
    return mesh
  }
  function box(parent, material, x, y, z, w, h, d, radius) {
    return part(parent, new RoundedBoxGeometry(w,h,d,4,radius), material,x,y,z)
  }
  function oval(parent, material, x, y, z, w,h,d) {
    const mesh = part(parent,new THREE.SphereGeometry(1,32,24),material,x,y,z)
    mesh.scale.set(w,h,d)
    return mesh
  }
  box(head,'porcelain',0,0,0,1.86,1.27,1.12,0.38)
  box(head,'glass',0,-0.01,0.48,1.61,0.95,0.32,0.24)
  for (const side of [-1,1]) {
    oval(head,'teal',side*0.91,-0.02,0,0.16,0.29,0.25)
    box(head,'eye',side*0.35,0.05,0.65,0.14,0.26,0.055,0.065)
    oval(bot,'teal',side*0.34,-1.15,0.08,0.26,0.20,0.35)
  }
  const smile = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.13,-0.17,0.66),new THREE.Vector3(0,-0.29,0.67),new THREE.Vector3(0.13,-0.17,0.66))
  part(head,new THREE.TubeGeometry(smile,16,0.025,8,false),'eye',0,0,0)
  box(head,'teal',0.38,0.70,-0.02,0.085,0.34,0.085,0.03)
  oval(head,'amber',0.38,0.9,-0.02,0.135,0.135,0.135)
  oval(bot,'porcelain',0,-0.55,0,0.65,0.61,0.48)
  box(bot,'teal',0,-0.48,0.46,0.47,0.24,0.06,0.06)
  for (const x of [-0.12,0,0.12]) oval(bot,x===0?'amber':'eye',x,-0.48,0.501,0.033,0.033,0.016)
  oval(bot,'porcelain',-0.72,-0.51,0,0.19,0.37,0.21).rotation.z=-0.32
  oval(bot,'teal',0.71,-0.35,0.02,0.23,0.18,0.18)
  oval(bot,'porcelain',0.94,-0.19,0.08,0.17,0.34,0.19).rotation.z=-0.65
  oval(bot,'teal',1.13,0.04,0.12,0.16,0.19,0.16)
  scene.add(new THREE.HemisphereLight(0xfffcf1,0x88bac1,2))
  for (const [x,y,z,intensity] of [[-3,5,4,3],[4,2,-2,3]]) {
    const light = new THREE.DirectionalLight(0xfff4db,intensity)
    light.position.set(x,y,z)
    scene.add(light)
  }
  bot.rotation.y=-0.19
  head.rotation.z=0.07
  const draw=()=>renderer.render(scene,camera)
  function resize() {
    const {clientWidth:w, clientHeight:h}=host
    if (!w || !h) return
    const half=Math.max(1.65,1.65*h/w)
    camera.top=half; camera.bottom=-half; camera.right=half*w/h; camera.left=-camera.right
    camera.updateProjectionMatrix()
    renderer.setSize(w,h,false)
    draw()
  }
  function look(event) {
    if (event.pointerType === 'touch' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const r=host.getBoundingClientRect()
    head.rotation.y=((event.clientX-r.left)/r.width-0.5)*0.55
    head.rotation.x=((event.clientY-r.top)/r.height-0.5)*0.28
    draw()
  }
  function reset(){ head.rotation.x=0; head.rotation.y=0; draw() }
  host.appendChild(renderer.domElement)
  const observer=new ResizeObserver(resize)
  observer.observe(host)
  host.addEventListener('pointermove',look)
  host.addEventListener('pointerleave',reset)
  resize()
  return () => {
    observer.disconnect()
    host.removeEventListener('pointermove',look); host.removeEventListener('pointerleave',reset)
    bot.traverse(node=>node.geometry?.dispose())
    Object.values(materials).forEach(material=>material.dispose())
    renderer.dispose(); renderer.domElement.remove()
  }
}
