import { carve } from './cast.js';
onmessage = ({ data: who }) => { const m = carve(who); postMessage({ who, m }, Object.values(m).flatMap((p) => [p.pos.buffer, p.nor.buffer, p.ix.buffer, p.bone.buffer])); };
