const denialMessages=[
 {title:'Your kung fu is weak.',symbol:'⬡',graphic:'shield'},
 {title:'Not today, keyboard warrior.',symbol:'✕',graphic:'cross'},
 {title:'The jewel stays with us.',symbol:'◆',graphic:'gem'},
 {title:'The vault has other plans.',symbol:'▣',graphic:'lock'},
 {title:'Nice try. Access denied.',symbol:'◎',graphic:'radar'},
 {title:'Your kung fu is not strong.',video:'/kung-fu.mp4'},
 {title:'You have been neutralized.',video:'/neutralized.mp4'},
 {title:'Flawless victory!',video:'/flawless-victory.mp4'}
];

// The opening draw selects one video; repeat cycles contain graphics only.
function createDenialOrder(random=Math.random,includeVideo=true){
 const shuffle=items=>{
   for(let i=items.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[items[i],items[j]]=[items[j],items[i]];}
   return items;
 };
 const indices=denialMessages.map((_,i)=>i);
 const graphics=shuffle(indices.filter(i=>!denialMessages[i].video));
 if(!includeVideo)return graphics;
 const videos=indices.filter(i=>denialMessages[i].video);
 return [videos[Math.floor(random()*videos.length)],...graphics];
}
