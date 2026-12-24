import {planChain} from './open-slots.mjs'
const examples=[
  ['Clinic', {days:[0,7,14,21,28],earlier:[[0],[1],[1,2],[2,3]]}],
  ['Clinic with a refusal',{days:[0,7,14,21,28],earlier:[[0],[1],[1,2],[2,3]],declined:[2]}],
  ['Workshop repairs',{days:[0,1,3,6],earlier:[[0],[0,1],[2]]}],
  ['University interviews',{days:[1,3,5,9,16,17],earlier:[[0],[0],[1,2],[2],[3,4]],declined:[2]}]
]
for(const [label,input] of examples)console.log(label,planChain(input))
