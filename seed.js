function demoDate(offset) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0,10);
}
export const seed = () => ({
 students:[{id:'s1',name:'Amelia Brown',grade:'Grade 7',classroom:'7A',parent:'Michelle Brown',email:'amelia@example.test'},{id:'s2',name:'Noah Campbell',grade:'Grade 7',classroom:'7A',parent:'David Campbell',email:'noah@example.test'},{id:'s3',name:'Zara Williams',grade:'Grade 8',classroom:'8B',parent:'Andrea Williams',email:'zara@example.test'},{id:'s4',name:'Liam Clarke',grade:'Grade 8',classroom:'8B',parent:'Jade Clarke',email:'liam@example.test'}],
 staff:[{id:'t1',name:'Sofia Bennett',role:'Teacher',subject:'Mathematics',email:'sofia@example.test'},{id:'t2',name:'Jordan Reid',role:'Teacher',subject:'Science',email:'jordan@example.test'}],
 classes:[{id:'c1',name:'7A',subject:'Mathematics',teacher:'Sofia Bennett',room:'201'},{id:'c2',name:'8B',subject:'Science',teacher:'Jordan Reid',room:'203'}],
 attendance:[{id:'a1',student:'s1',date:demoDate(0),status:'Present'},{id:'a2',student:'s2',date:demoDate(0),status:'Late'},{id:'a3',student:'s3',date:demoDate(0),status:'Present'},{id:'a4',student:'s4',date:demoDate(0),status:'Absent'}],
 grades:[{id:'g1',student:'s1',subject:'Mathematics',assessment:'Algebra quiz',score:92},{id:'g2',student:'s2',subject:'Mathematics',assessment:'Algebra quiz',score:86},{id:'g3',student:'s3',subject:'Science',assessment:'Lab report',score:94}],
 assignments:[{id:'as1',title:'Algebra practice',subject:'Mathematics',classroom:'7A',due:demoDate(5),description:'Complete questions 1–12.'},{id:'as2',title:'Ecosystem poster',subject:'Science',classroom:'8B',due:demoDate(7),description:'Illustrate a local ecosystem.'}],
 submissions:[], behavior:[{id:'b1',student:'s1',date:demoDate(-3),type:'Positive',note:'Helped a classmate understand fractions.'}],
 messages:[{id:'m1',sender:'Principal',recipient:'All',subject:'School community reminder',body:'Check the calendar for upcoming school activities.',date:demoDate(0)}],
 events:[{id:'e1',title:'Parent–teacher conferences',date:demoDate(4),type:'Meeting'},{id:'e2',title:'Winter concert',date:demoDate(8),type:'School event'}],
 schools:[{id:'sc1',name:'Cedar Grove Academy',plan:'Professional',status:'Active',contact:'office@example.test'}]
});
