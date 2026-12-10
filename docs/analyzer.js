const WEEKDAYS=["Понедельник","Вторник","Среда","Четверг","Пятница","Суббота","Воскресенье"];
const MONTHS=["Январь","Февраль","Март","Апрель","Май","Июнь","Июль","Август","Сентябрь","Октябрь","Ноябрь","Декабрь"];
const STOP=new Set("и в во не что он на я с со как а то все она так его но да ты к у же вы за бы по ее мне было вот от меня еще нет о из ему теперь когда даже ну ли если или уже быть был была были это этот эта эти там тут где кто для до при под над мы они их им вам нас моя мой твой свой такой также просто очень может можно будет есть чтобы потом потому только".split(" "));
function textOf(v){if(typeof v==="string")return v;if(Array.isArray(v))return v.map(x=>typeof x==="string"?x:String(x?.text??"")).join("");return "";}
function dateParts(s){const m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/.exec(String(s||""));return m?{year:+m[1],month:+m[2],day:+m[3],hour:+m[4],key:m[1]+"-"+m[2]+"-"+m[3]}:null;}
function channelType(t){return /channel|broadcast/i.test(String(t||""));}
function countMap(map,key,n=1){map.set(key,(map.get(key)||0)+n);}
function top(map,n){return [...map.entries()].sort((a,b)=>b[1]-a[1]).slice(0,n);}
function fmtDuration(sec){sec=Math.max(0,Math.floor(Number(sec)||0));const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;return h?h+" ч "+m+" мин "+s+" с":m?m+" мин "+s+" с":s+" с";}
function emojisIn(s){const out=[];if(typeof Intl.Segmenter==="function"){const seg=new Intl.Segmenter("ru",{granularity:"grapheme"});for(const x of seg.segment(s)){if(/[\p{Extended_Pictographic}\uFE0F]/u.test(x.segment)||/^[#*0-9]\uFE0F?\u20E3$/u.test(x.segment))out.push(x.segment);}}else{for(const x of s.match(/[\p{Extended_Pictographic}](?:\uFE0F|\u200D[\p{Extended_Pictographic}])*/gu)||[])out.push(x);}return out;}

function simpleWordStem(word){
 const suffixes=["иями","ями","ами","его","ого","ему","ому","ыми","ими","ее","ие","ые","ое","ей","ий","ый","ой","ем","им","ым","ом","ую","юю","ая","яя","ою","ею","ов","ев","ёв","ам","ям","ах","ях","ы","и","а","я","у","ю","е","о","ь","s","es","ed","ing"];
 for(const suffix of suffixes){if(word.length-suffix.length>=3&&word.endsWith(suffix))return word.slice(0,-suffix.length);}
 return word;
}
function searchWord(data,year,query,mode){
 const tokens=String(query||"").toLowerCase().match(/[a-zа-яё]+/giu)||[];
 if(tokens.length!==1)throw new Error("Введи одно слово без пробелов.");
 const needle=tokens[0],target=mode==="forms"?simpleWordStem(needle):needle;
 const ownId=String(data?.personal_information?.user_id??"").replace(/^user/i,"");
 const isOwn=sender=>String(sender??"").replace(/^user/i,"")===ownId&&ownId!=="";
 const monthly=Array(12).fill(0);let total=0,messages=0;const variants=new Map();
 for(const chat of data?.chats?.list||[])for(const msg of chat.messages||[]){
  if(msg.type!=="message"||!isOwn(msg.from_id))continue;
  const d=dateParts(msg.date);if(!d||d.year!==year)continue;
  const words=textOf(msg.text).toLowerCase().match(/[a-zа-яё]+/giu)||[];
  let count=0;for(const word of words){const match=mode==="forms"?simpleWordStem(word)===target:word===target;if(match){count++;countMap(variants,word);}}
  if(count){total+=count;messages++;monthly[d.month-1]+=count;}
 }
 return {query:needle,mode,total,messages,monthly,variants:top(variants,12)};
}
function analyzeMessages(data,year){
 const chats=data?.chats?.list||[],ownId=String(data?.personal_information?.user_id??""),own=ownId?"user"+ownId:null;
 const outgoing=[],incoming=[],hours=new Map(),weekdays=new Map(),months=new Map(),days=new Map(),allChats=new Map(),personal=new Map(),groups=new Map(),channels=new Map(),category=new Map(),chatNames=new Map(),personalNames=new Map(),sent=new Map(),received=new Map();
 for(const chat of chats){const type=chat.type||"unknown",name=chat.name||"Без названия",id=String(chat.id??name),isChannel=channelType(type),selected=[];
  for(const msg of chat.messages||[]){if(msg.type!=="message")continue;const d=dateParts(msg.date);if(!d||d.year!==year)continue;const sender=String(msg.from_id??""),item={date:msg.date,day:d.key,hour:d.hour,weekday:(new Date(Date.UTC(d.year,d.month-1,d.day)).getUTCDay()+6)%7,month:d.month,text:textOf(msg.text),chat_name:name,chat_id:id,chat_type:type,sender,from:msg.from||""};selected.push(item);if(own&&sender===own)outgoing.push(item);else{incoming.push(item);if(type==="personal_chat"&&msg.from){if(!personalNames.has(id))personalNames.set(id,new Map());countMap(personalNames.get(id),String(msg.from).trim());}}}
  if(!selected.length)continue;chatNames.set(id,name);countMap(category,type,selected.length);countMap(allChats,id,selected.length);
  if(type==="personal_chat"){countMap(personal,id,selected.length);countMap(sent,id,selected.filter(x=>own&&x.sender===own).length);countMap(received,id,selected.filter(x=>!own||x.sender!==own).length);}
  else if(isChannel)countMap(channels,id,selected.length);else if(["private_group","private_supergroup","public_supergroup"].includes(type))countMap(groups,id,selected.length);
 }
 for(const x of outgoing){countMap(hours,x.hour);countMap(weekdays,x.weekday);countMap(months,x.month);countMap(days,x.day);}
 const display=id=>{const nm=personalNames.get(id);return nm?.size?[...nm.entries()].sort((a,b)=>b[1]-a[1])[0][0]:chatNames.get(id)||"Без названия";};
 const topNames=map=>top(map,10).map(([id,n])=>[display(id),n]);
 const active=[...days.keys()].sort(),now=new Date(),end=new Date(Math.min(Date.UTC(year,11,31),Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()))),start=Date.UTC(year,0,1),totalDays=Math.max(0,Math.floor((end-start)/86400000)+1);
 let streak=0,maxStreak=0,gap=0;for(let i=0;i<active.length;i++){const cur=Date.parse(active[i]+"T00:00:00Z");if(i&&cur-Date.parse(active[i-1]+"T00:00:00Z")===86400000)streak++;else streak=1;maxStreak=Math.max(maxStreak,streak);if(i)gap=Math.max(gap,Math.round((cur-Date.parse(active[i-1]+"T00:00:00Z"))/86400000)-1);}
 const texts=outgoing.map(x=>x.text.trim()).filter(Boolean),mostDay=top(days,1),topPeople=top(personal,10).map(([id,n])=>({name:display(id),messages:n,sent:sent.get(id)||0,received:received.get(id)||0}));
 const channelTop=top(channels,10).map(([id,n])=>({name:chatNames.get(id)||"Без названия",messages:n}));
 return {year,total_outgoing:outgoing.length,total_incoming:incoming.length,total_messages:outgoing.length+incoming.length,active_days:active.length,inactive_days:Math.max(0,totalDays-active.length),total_days:totalDays,most_active_hour:top(hours,1),hourly_activity:Object.fromEntries(Array.from({length:24},(_,h)=>[h,hours.get(h)||0])),most_active_day:mostDay,most_active_day_label:mostDay[0]?.[0]?mostDay[0][0].split("-").reverse().join("."):null,daily_activity:Object.fromEntries(days),most_active_weekday:top(weekdays,7).map(([k,v])=>[WEEKDAYS[k],v]),weekday_activity:Object.fromEntries(WEEKDAYS.map((x,k)=>[x,weekdays.get(k)||0])),most_active_month:top(months,12).map(([k,v])=>[MONTHS[k-1],v]),monthly_activity:Object.fromEntries(MONTHS.map((x,i)=>[x,months.get(i+1)||0])),longest_streak:maxStreak,longest_gap:gap,average_chars:texts.length?Math.round(texts.reduce((a,x)=>a+x.length,0)/texts.length*100)/100:0,average_words:texts.length?Math.round(texts.reduce((a,x)=>a+x.split(/\s+/).filter(Boolean).length,0)/texts.length*100)/100:0,chat_categories:Object.fromEntries(category),interlocutor_count:personal.size,top_chats:topNames(allChats),top_personal_chats:topNames(personal),top_people:topPeople,top_groups:topNames(groups),channel_count:channels.size,channel_messages:[...channels.values()].reduce((a,b)=>a+b,0),top_channels:channelTop,channels_available:channels.size>0};
}
function analyzeText(data,year){
 const ownId=String(data?.personal_information?.user_id??""),own=ownId?"user"+ownId:null,words=new Map(),emojiCounts=new Map(),bigrams=new Map(),trigrams=new Map(),unique=new Set(),lengths=new Map();let totalText=0,chars=0,totalWords=0,longest=0;
 for(const chat of data?.chats?.list||[])for(const msg of chat.messages||[]){if(msg.type!=="message"||!own||String(msg.from_id??"")!==own)continue;const d=dateParts(msg.date);if(!d||d.year!==year)continue;const txt=textOf(msg.text).trim();if(!txt)continue;totalText++;chars+=txt.length;longest=Math.max(longest,txt.length);const bucket=txt.length<=20?"1–20":txt.length<=50?"21–50":txt.length<=100?"51–100":txt.length<=200?"101–200":"201+";countMap(lengths,bucket);for(const e of emojisIn(txt))countMap(emojiCounts,e);
 const raw=txt.toLowerCase().match(/[a-zа-яё]+/giu)||[],normalized=raw.filter(w=>w.length>=2),meaningful=normalized.filter(w=>!STOP.has(w));totalWords+=raw.length;for(const w of meaningful){countMap(words,w);unique.add(w);}for(let i=0;i<normalized.length-1;i++)countMap(bigrams,normalized.slice(i,i+2).join(" "));for(let i=0;i<normalized.length-2;i++)countMap(trigrams,normalized.slice(i,i+3).join(" "));
 }
 return {total_text_messages:totalText,total_characters:chars,total_words:totalWords,unique_words:unique.size,top_words:top(words,30),top_emojis:top(emojiCounts,20),top_bigrams:top(bigrams,15),top_trigrams:top(trigrams,15),longest_message_length:longest,average_chars:totalText?Math.round(chars/totalText*100)/100:0,average_words:totalText?Math.round(totalWords/totalText*100)/100:0,length_categories:Object.fromEntries(lengths)};
}
function analyzeMedia(data,year){
 const ownId=String(data?.personal_information?.user_id??""),own=ownId?"user"+ownId:null,metrics={photos:new Map(),videos:new Map(),audio:new Map(),files:new Map(),voice_messages:new Map(),video_messages:new Map()},stickerEmoji=new Map(),extensions=new Map();let stickerCount=0,totalSize=0,longVoice=0,longVideo=0,totalVoice=0,totalVideo=0;
 for(const chat of data?.chats?.list||[]){const scope=channelType(chat.type)?"channels":"chats";for(const msg of chat.messages||[]){if(msg.type!=="message")continue;const d=dateParts(msg.date);if(!d||d.year!==year)continue;const isOwn=!!own&&String(msg.from_id??"")===own,mt=String(msg.media_type||"no_media"),duration=Number(msg.duration_seconds)||0,mime=String(msg.mime_type||"").toLowerCase(),filename=msg.file_name||"",hasFile=!!(msg.file||filename);
 if(mt==="voice_message"){countMap(metrics.voice_messages,scope);longVoice=Math.max(longVoice,duration);totalVoice+=duration;}if(mt==="video_message"){countMap(metrics.video_messages,scope);longVideo=Math.max(longVideo,duration);totalVideo+=duration;}
 if(mt==="photo"||msg.photo||(mime.startsWith("image/")&&mt!=="sticker"))countMap(metrics.photos,scope);
 if(["video_file","video_message","animation"].includes(mt)||(mime.startsWith("video/")&&mt!=="sticker"))countMap(metrics.videos,scope);
 if(["audio_file","voice_message"].includes(mt)||mime.startsWith("audio/"))countMap(metrics.audio,scope);
 if(["file","document","document_file"].includes(mt)||(hasFile&&["no_media","unknown"].includes(mt)))countMap(metrics.files,scope);
 if(isOwn&&scope==="chats"&&mt==="sticker"){stickerCount++;if(msg.sticker_emoji)countMap(stickerEmoji,msg.sticker_emoji);}
 totalSize+=Number(msg.file_size||msg.photo_file_size||0)||0;const ext=filename.match(/\.[^.]+$/)?.[0]?.toLowerCase();if(ext)countMap(extensions,ext);
 }}
 const split=m=>({channels:m.get("channels")||0,chats:m.get("chats")||0}),sum=m=>[...m.values()].reduce((a,b)=>a+b,0);
 return {total_stickers:stickerCount,sticker_emojis:top(stickerEmoji,20),photos:sum(metrics.photos),videos:sum(metrics.videos),audio:sum(metrics.audio),files:sum(metrics.files),voice_messages:sum(metrics.voice_messages),video_messages:sum(metrics.video_messages),photos_by_scope:split(metrics.photos),videos_by_scope:split(metrics.videos),audio_by_scope:split(metrics.audio),files_by_scope:split(metrics.files),voice_messages_by_scope:split(metrics.voice_messages),video_messages_by_scope:split(metrics.video_messages),longest_voice:longVoice,longest_voice_label:fmtDuration(longVoice),total_voice_duration:totalVoice,total_voice_duration_label:fmtDuration(totalVoice),longest_video_message:longVideo,longest_video_message_label:fmtDuration(longVideo),total_video_message_duration:totalVideo,total_video_message_duration_label:fmtDuration(totalVideo),file_extensions:top(extensions,20),total_size:totalSize};
}
function analyzeInteractions(data,year){
 const ownId=String(data?.personal_information?.user_id??""),own=ownId?"user"+ownId:null,reactionCounts=new Map(),reactors=new Map(),chatReactions=new Map(),replies=new Map(),monthly=new Map();let total=0,withReactions=0,ownReactions=0,totalReplies=0;const topMessages=[];
 for(const chat of data?.chats?.list||[]){const chatName=chat.name||"Без названия",messages=chat.messages||[],ownMessages=new Map();for(const msg of messages){if(msg.type!=="message"||!own||String(msg.from_id??"")!==own)continue;const d=dateParts(msg.date);if(d?.year===year)ownMessages.set(String(msg.id),msg);}
 for(const msg of messages){if(msg.type!=="message")continue;const sender=String(msg.from_id??""),reactions=msg.reactions||[];for(const r of reactions)for(const u of r.recent||[]){if(String(u.from_id??"")===own){const d=dateParts(u.date);if(d?.year===year)ownReactions++;}}
 if(ownMessages.has(String(msg.id))){let perMessage=0;for(const r of reactions){const n=Number(r.count)||0;total+=n;perMessage+=n;if(r.type==="emoji"&&r.emoji)countMap(reactionCounts,r.emoji,n);else if(r.type==="custom_emoji")countMap(reactionCounts,"Пользовательский стикер",n);for(const u of r.recent||[]){if(String(u.from_id??"")!==own)countMap(reactors,u.from||"Неизвестный");const d=dateParts(u.date);if(d?.year===year)countMap(monthly,String(d.month).padStart(2,"0"));}}
 if(perMessage){withReactions++;countMap(chatReactions,chatName,perMessage);topMessages.push({chat:chatName,message_id:msg.id,reactions:perMessage});}}
 if(sender!==own&&msg.reply_to_message_id!=null&&ownMessages.has(String(msg.reply_to_message_id))){totalReplies++;countMap(replies,msg.from||"Неизвестный");}
 }}
 topMessages.sort((a,b)=>b.reactions-a.reactions);
 return {total_reactions:total,own_reactions:ownReactions,own_reactions_note:"Подсчитаны реакции пользователя, присутствующие в recent экспорта Telegram; полный архив реакций может быть недоступен.",messages_with_reactions:withReactions,top_reactions:top(reactionCounts,20),top_reactors:top(reactors,20),top_reaction_chats:top(chatReactions,10),top_messages:topMessages.slice(0,10),total_replies:totalReplies,top_repliers:top(replies,10),monthly_reactions:Object.fromEntries([...monthly.entries()].sort())};
}
async function handleFile(file){try{postMessage({type:"progress",message:"Читаем JSON-файл…"});const raw=await file.text();let data;try{data=JSON.parse(raw);}catch{throw new Error("Не удалось прочитать JSON. Проверь файл экспорта.");}if(!data||!data.chats||!Array.isArray(data.chats.list))throw new Error("Это не похоже на JSON-экспорт Telegram: раздел chats.list не найден.");const years=new Set();let messageCount=0;for(const chat of data.chats.list)for(const m of chat.messages||[]){if(m.type!=="message")continue;const d=dateParts(m.date);if(d){years.add(d.year);messageCount++;}}const sorted=[...years].sort((a,b)=>b-a);if(!sorted.length)throw new Error("В экспорте не найдено сообщений с корректными датами.");postMessage({type:"loaded",years:sorted,default_year:sorted.includes(2026)?2026:sorted[0],chat_count:data.chats.list.length,message_count:messageCount});self.exportData=data;}catch(e){postMessage({type:"error",message:e.message||"Не удалось обработать файл."});}}
self.onmessage=async e=>{const {type,file,year,query,mode}=e.data||{};if(type==="load")await handleFile(file);else if(type==="searchWord"){try{if(!self.exportData)throw new Error("Сначала загрузи экспорт.");const result=searchWord(self.exportData,year,query,mode);postMessage({type:"wordSearchResult",data:result});}catch(err){postMessage({type:"wordSearchError",message:err.message||"Ошибка поиска."});}}else if(type==="analyze"){try{if(!self.exportData)throw new Error("Сначала загрузи экспорт.");postMessage({type:"progress",message:"Считаем статистику…"});const result={year,messages:analyzeMessages(self.exportData,year),text:analyzeText(self.exportData,year),media:analyzeMedia(self.exportData,year),interactions:analyzeInteractions(self.exportData,year)};postMessage({type:"analyzed",data:result});}catch(err){postMessage({type:"error",message:err.message||"Ошибка анализа."});}}};