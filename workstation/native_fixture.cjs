'use strict'
require('./project.js')
const bridge=require('../monotribe/studio.js')
module.exports=()=>{
  const {set}=bridge.fromStudio(Score.make())
  const pattern=set.patterns[0]
  set.patterns=[pattern]
  set.order=[0]
  pattern.panel.mode='link'
  pattern.flux.a={on:true,events:[
    {at:3,gate:4,pitch:6011,tie:false},
    {at:7,gate:20,pitch:6049,tie:true},
    {at:27,gate:23,pitch:6266,tie:true},
    {at:53,gate:2,pitch:7105,tie:false},
    {at:55,gate:5,pitch:7201,tie:false},
    {at:191,gate:1,pitch:0,tie:false}
  ]}
  pattern.flux.b={on:true,events:[{at:0,gate:192,pitch:6342,tie:false}]}
  Object.assign(pattern.panel.a.hat[0],{half:89,roll:3})
  Object.assign(pattern.panel.b.snare[7],{level:42,half:21,roll:4})
  const {project}=bridge.toStudio(set)
  project.name='Native turns'
  project.timing.push({bar:1,tick:12,us:600000})
  return Score.validate(project)
}
