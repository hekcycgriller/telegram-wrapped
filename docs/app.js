const worker=new Worker("./analyzer.js");
const $=id=>document.getElementById(id);
const fmt=v=>new Intl.NumberFormat("ru-RU").format(Number(v)||0);
const shortMonths=["янв","фев","мар","апр","май","июн","июл","авг","сен","окт","ноя","дек"];
let currentData=null,activeFile=null,workerLoaded=false;
const fileInput=$("fileInput"),dropZone=$("dropZone"),uploadPanel=$("uploadPanel"),dashboard=$("dashboard"),results=$("results"),loading=$("loading"),exportButton=$("exportCards");
function setText(id,value){$(id).textContent=value??"—";}
fileInput.addEventListener("change",()=>{if(fileInput.files[0])uploadFile(fileInput.files[0]);});
["dragenter","dragover"].forEach(type=>dropZone.addEventListener(type,e=>{e.preventDefault();dropZone.classList.add("drag");}));
["dragleave","drop"].forEach(type=>dropZone.addEventListener(type,e=>{e.preventDefault();dropZone.classList.remove("drag");}));
dropZone.addEventListener("drop",e=>{const f=e.dataTransfer.files[0];if(f)uploadFile(f);});
$("changeFile").addEventListener("click",resetApp);
$("yearSelect").addEventListener("change",()=>loadYear(Number($("yearSelect").value)));
exportButton.addEventListener("click",exportCard);
$("wordSearchButton").addEventListener("click",runWordSearch);
$("wordSearchInput").addEventListener("keydown",e=>{if(e.key==="Enter")runWordSearch();});

function resetApp(){currentData=null;activeFile=null;workerLoaded=false;dashboard.hidden=true;uploadPanel.hidden=false;results.hidden=true;$("changeFile").hidden=true;$("uploadError").textContent="";$("analysisError").textContent="";fileInput.value="";}
function uploadFile(file){
 $("uploadError").textContent="";
 if(!file.name.toLowerCase().endsWith(".json")){$("uploadError").textContent="Нужен JSON-файл Telegram.";return;}
 if(file.size>200*1024*1024){$("uploadError").textContent="Файл больше 200 МБ. Для стабильной работы лучше использовать экспорт меньшего размера.";return;}
 activeFile=file;$("uploadError").textContent="";dropZone.querySelector("strong").textContent="Читаем экспорт…";
 loading.hidden=false;worker.postMessage({type:"load",file});
}
function loadYear(year){if(!workerLoaded)return;setYearTheme(year);exportButton.disabled=true;loading.hidden=false;results.hidden=true;$("analysisError").textContent="";$("yearTitle").textContent=year;worker.postMessage({type:"analyze",year});}
worker.onmessage=e=>{
 const m=e.data||{};
 if(m.type==="progress"){loading.textContent=m.message||"Обработка…";return;}
 if(m.type==="error"){loading.hidden=true;$("uploadError").textContent=m.message;if(!workerLoaded)$("uploadError").textContent=m.message;else $("analysisError").textContent=m.message;dropZone.querySelector("strong").textContent="Загрузи экспорт Telegram";return;}
 if(m.type==="loaded"){
  workerLoaded=true;dropZone.querySelector("strong").textContent="Экспорт загружен";const select=$("yearSelect");select.replaceChildren();
  m.years.forEach(y=>{const option=document.createElement("option");option.value=y;option.textContent=y;select.append(option);});
  select.value=String(m.default_year);uploadPanel.hidden=true;dashboard.hidden=false;$("changeFile").hidden=false;
  $("subtitle").textContent=fmt(m.message_count)+" сообщений · "+fmt(m.chat_count)+" чатов · "+activeFile.name;
  loadYear(m.default_year);return;
 }
 if(m.type==="wordSearchResult"||m.type==="wordSearchError"){
  const button=$("wordSearchButton");button.disabled=false;button.textContent="Найти";
  if(m.type==="wordSearchResult")renderWordSearch(m.data);
  else $("wordSearchResult").textContent=m.message||"Не удалось выполнить поиск.";
  return;
 }
 if(m.type==="analyzed"){currentData=m.data;render(m.data);results.hidden=false;loading.hidden=true;exportButton.disabled=false;}
};
worker.onerror=e=>{$("wordSearchButton").disabled=false;$("wordSearchButton").textContent="Найти";$("analysisError").textContent="Ошибка фонового обработчика: "+(e.message||"неизвестная ошибка");loading.hidden=true;};

function runWordSearch(){
 const query=$("wordSearchInput").value.trim();
 const root=$("wordSearchResult"),button=$("wordSearchButton");
 if(!query){root.textContent="Сначала введи слово.";return;}
 if(!workerLoaded){root.textContent="Сначала загрузи экспорт Telegram.";return;}
 const year=Number($("yearSelect").value);
 root.textContent="Ищем в твоих сообщениях…";
 $("wordSearchMonths").hidden=true;
 button.disabled=true;button.textContent="Ищем…";
 try{worker.postMessage({type:"searchWord",year,query,mode:$("wordSearchMode").value});}
 catch(err){button.disabled=false;button.textContent="Найти";root.textContent="Не удалось запустить поиск: "+(err.message||"ошибка");}
}
function renderWordSearch(data){
 const root=$("wordSearchResult");root.replaceChildren();
 const number=document.createElement("strong");number.className="word-search-total";number.textContent=fmt(data.total)+" раз";
 const description=document.createElement("span");description.textContent="Слово «"+data.query+"» найдено в "+fmt(data.messages)+" сообщениях.";
 root.append(number,description);
 if(data.mode==="forms"&&data.variants.length){const variants=document.createElement("p");variants.className="word-search-variants";variants.textContent="Найденные формы: "+data.variants.map(([w,n])=>w+" ("+fmt(n)+")").join(", ");root.append(variants);}
 const months=$("wordSearchMonths");months.replaceChildren();const max=Math.max(1,...data.monthly);
 data.monthly.forEach((n,i)=>{const item=document.createElement("div");item.className="word-month";const bar=document.createElement("div");bar.className="word-month-bar";bar.style.height=Math.max(3,n/max*100)+"%";bar.dataset.tooltip=shortMonths[i]+": "+fmt(n);const label=document.createElement("span");label.textContent=shortMonths[i];item.append(bar,label);months.append(item);});
 months.hidden=false;
}
function setYearTheme(year){
 const palettes=[["#a78bfa","#f0a0d4","rgba(126,82,210,.25)","rgba(196,74,151,.20)"],["#68c8d8","#8e9cff","rgba(48,157,184,.24)","rgba(91,102,205,.20)"],["#f0a35e","#e879a8","rgba(201,111,48,.23)","rgba(190,76,126,.19)"],["#72c6a0","#b6d77b","rgba(57,155,111,.23)","rgba(142,173,68,.19)"],["#e28ac8","#a78bfa","rgba(181,79,150,.22)","rgba(110,79,200,.20)"],["#e1bd68","#e58d70","rgba(176,139,52,.23)","rgba(191,91,67,.19)"]];
 const p=palettes[Math.abs(Number(year)||0)%palettes.length],root=document.documentElement;
 root.style.setProperty("--year-accent",p[0]);root.style.setProperty("--year-accent-2",p[1]);root.style.setProperty("--year-glow-1",p[2]);root.style.setProperty("--year-glow-2",p[3]);root.style.setProperty("--year-gradient","linear-gradient(130deg,"+p[0]+","+p[1]+")");
}
function render(data){
 const m=data.messages,t=data.text,i=data.interactions,media=data.media;
 setText("totalMessages",fmt(m.total_messages));setText("outgoing",fmt(m.total_outgoing));setText("incoming",fmt(m.total_incoming));setText("activeDays",fmt(m.active_days));setText("activeDaysFoot","из "+fmt(m.total_days)+" дней");setText("inactiveDays",fmt(m.inactive_days));setText("interlocutors",fmt(m.interlocutor_count));setText("averageLength",fmt(Math.round(m.average_chars))+" симв.");
 const hour=m.most_active_hour?.[0],month=m.most_active_month?.[0],day=m.most_active_day?.[0],weekday=m.most_active_weekday?.[0];
 setText("activeHour",hour?String(hour[0]).padStart(2,"0")+":00 · "+fmt(hour[1])+" сообщ.":"—");setText("activeMonth",month?month[0]+" · "+fmt(month[1])+" сообщ.":"—");
 setText("activeDay",day?(m.most_active_day_label||day[0]):"—");setText("activeDayCount",day?fmt(day[1])+" отправленных сообщений":"Нет сообщений");setText("activeWeekday",weekday?weekday[0]:"—");setText("activeWeekdayCount",weekday?fmt(weekday[1])+" отправленных сообщений":"Нет сообщений");setText("longestStreak",fmt(m.longest_streak)+" дн.");setText("longestGap",fmt(m.longest_gap)+" дн.");
 renderHours(m.hourly_activity||{},hour?.[0]);renderMonths(m.monthly_activity||{});renderHeatmap(m.year,m.daily_activity||{});
 renderRanking("personalTop",m.top_people||[],true);renderRanking("groupTop",m.top_groups||[]);renderRanking("reactorTop",i.top_reactors||[]);renderRanking("channelTop",(m.top_channels||[]).map(x=>[x.name,x.messages]));
 renderChips("wordTop",t.top_words||[]);renderEmojiList("emojiTop",t.top_emojis||[]);renderEmojiList("reactionTop",i.top_reactions||[]);renderChips("stickerTop",media.sticker_emojis||[],true);
 setText("averageWords",fmt(t.average_words));setText("uniqueWords",fmt(t.unique_words));setText("reactionTotal",fmt(i.total_reactions));setText("ownReactionTotal",fmt(i.own_reactions));setText("ownReactionNote",i.own_reactions_note);
 setText("voiceCount",fmt(media.voice_messages));setText("longestVoice",media.longest_voice_label);setText("voiceDuration",media.total_voice_duration_label);setText("voiceChannels",fmt(media.voice_messages_by_scope.channels));setText("voiceChats",fmt(media.voice_messages_by_scope.chats));
 setText("videoMessageCount",fmt(media.video_messages));setText("longestVideoMessage",media.longest_video_message_label);setText("videoMessageDuration",media.total_video_message_duration_label);setText("videoMessageChannels",fmt(media.video_messages_by_scope.channels));setText("videoMessageChats",fmt(media.video_messages_by_scope.chats));
 for(const key of ["photos","videos","audio","files"]){setText(key,fmt(media[key]));setText(key+"Channels",fmt(media[key+"_by_scope"].channels));setText(key+"Chats",fmt(media[key+"_by_scope"].chats));}
 setText("stickerCount",fmt(media.total_stickers));
 $("channelsPanel").hidden=!m.channels_available;if(m.channels_available){setText("channelCount",fmt(m.channel_count));setText("channelMessages",fmt(m.channel_messages));}
}
function renderHours(values,activeHour){
 const root=$("hourChart");root.replaceChildren();const max=Math.max(1,...Object.values(values).map(Number));
 for(let h=0;h<24;h++){const n=Number(values[h]||0),bar=document.createElement("button");bar.className="hour-bar"+(Number(h)===Number(activeHour)?" active":"");bar.style.height=Math.max(3,n/max*100)+"%";bar.dataset.tooltip=String(h).padStart(2,"0")+":00 · "+fmt(n)+" сообщений";bar.setAttribute("aria-label",bar.dataset.tooltip);root.append(bar);}
}
function renderMonths(values){const root=$("monthChart");root.replaceChildren();const max=Math.max(1,...Object.values(values).map(Number));Object.entries(values).forEach(([name,n],index)=>{const col=document.createElement("div");col.className="month-col";const bar=document.createElement("button");bar.className="month-bar";bar.style.height=Math.max(2,Number(n)/max*100)+"%";bar.dataset.tooltip=name+" · "+fmt(n)+" сообщений";bar.setAttribute("aria-label",bar.dataset.tooltip);const label=document.createElement("span");label.textContent=shortMonths[index];col.append(bar,label);root.append(col);});}
function renderHeatmap(year,values){
 const grid=$("heatmap"),months=$("heatmapMonths");grid.replaceChildren();months.replaceChildren();
 const start=new Date(Date.UTC(year,0,1)),end=new Date(Date.UTC(year,11,31)),count=Math.round((end-start)/86400000)+1,offset=(start.getUTCDay()+6)%7,weeks=Math.ceil((offset+count)/7),max=Math.max(1,...Object.values(values).map(Number)),monthNames=["янв","фев","мар","апр","май","июн","июл","авг","сен","окт","ноя","дек"];
 grid.style.gridTemplateColumns="repeat("+weeks+",12px)";months.style.gridTemplateColumns="repeat("+weeks+",12px)";
 for(let mo=0;mo<12;mo++){const first=new Date(Date.UTC(year,mo,1)),week=Math.floor((offset+(first-start)/86400000)/7)+1,label=document.createElement("span");label.textContent=monthNames[mo];label.style.gridColumn=String(week);label.style.gridRow="1";months.append(label);}
 const today=new Date();for(let n=0;n<count;n++){const d=new Date(start.getTime()+n*86400000),key=d.toISOString().slice(0,10),value=Number(values[key]||0),week=Math.floor((offset+n)/7)+1,weekday=(offset+n)%7,cell=document.createElement("button");cell.className="heat-day";const ratio=value/max,level=value===0?0:ratio<=.25?1:ratio<=.5?2:ratio<=.75?3:4;cell.classList.add("level-"+level);cell.style.gridColumn=week;cell.style.gridRow=weekday+1;cell.title=d.toLocaleDateString("ru-RU",{timeZone:"UTC"})+": "+fmt(value)+" сообщений";if(d>new Date(Date.UTC(today.getFullYear(),today.getMonth(),today.getDate())))cell.classList.add("future");cell.addEventListener("click",()=>setText("heatSelected",cell.title));grid.append(cell);}
 setText("heatSelected","Выбери день в календаре");
}
function renderRanking(id,items,detailed=false){const root=$(id);root.replaceChildren();if(!items.length){const li=document.createElement("li");li.textContent="Нет данных за этот год";root.append(li);return;}items.slice(0,10).forEach((item,index)=>{const arr=Array.isArray(item),name=arr?item[0]:item.name,count=arr?item[1]:item.messages,li=document.createElement("li"),num=document.createElement("span"),title=document.createElement("span"),total=document.createElement("span");num.className="rank-num";num.textContent=String(index+1).padStart(2,"0");title.className="rank-name";title.textContent=name;total.className="rank-count";total.textContent=fmt(count);li.append(num,title,total);if(detailed&&!arr){const sub=document.createElement("span");sub.className="rank-detail";sub.textContent="↑ "+fmt(item.sent)+" · ↓ "+fmt(item.received);li.append(sub);}root.append(li);});}
function renderChips(id,items,sticker=false){const root=$(id);root.replaceChildren();if(!items.length){root.textContent=sticker?"Нет данных об emoji стикеров":"Нет данных";return;}items.slice(0,sticker?1:20).forEach(([label,n])=>{const el=document.createElement("span");el.className=sticker?"sticker-chip":"chip";el.textContent=String(label)+" · "+fmt(n);root.append(el);});}
function renderEmojiList(id,items){const root=$(id);root.replaceChildren();if(!items.length){root.textContent="Нет данных";return;}items.slice(0,8).forEach(([symbol,n])=>{const el=document.createElement("div"),e=document.createElement("b"),v=document.createElement("span");el.className="emoji-item";e.textContent=symbol;v.textContent=fmt(n);el.append(e,v);root.append(el);});}
function exportCard(){
 if(!currentData)return;const {year,messages:m,text:t,media}=currentData,canvas=document.createElement("canvas");canvas.width=1080;canvas.height=1350;const c=canvas.getContext("2d"),accent=getComputedStyle(document.documentElement).getPropertyValue("--year-accent").trim()||"#a78bfa",accent2=getComputedStyle(document.documentElement).getPropertyValue("--year-accent-2").trim()||"#f0a0d4";
 const bg=c.createLinearGradient(0,0,1080,1350);bg.addColorStop(0,"#11101b");bg.addColorStop(.6,"#21182e");bg.addColorStop(1,"#10131d");c.fillStyle=bg;c.fillRect(0,0,1080,1350);c.strokeStyle="rgba(255,255,255,.13)";c.lineWidth=2;c.roundRect(32,32,1016,1286,30);c.stroke();
 c.fillStyle="#c7bfd8";c.font="700 26px Arial";c.fillText("TELEGRAM WRAPPED",78,105);c.fillStyle=accent2;c.font="700 30px Arial";c.fillText(String(year),900,105);
 c.fillStyle="#fff";c.font="800 62px Arial";c.fillText("Твой год в цифрах",78,230);
 const cards=[["Всего сообщений",fmt(m.total_messages)],["Отправлено тобой",fmt(m.total_outgoing)],["Активных дней",fmt(m.active_days)+" / "+fmt(m.total_days)],["Собеседников",fmt(m.interlocutor_count)],["Фотографий",fmt(media.photos)],["Голосовых",fmt(media.voice_messages)]];
 cards.forEach((item,i)=>{const x=78+(i%2)*470,y=330+Math.floor(i/2)*185;c.fillStyle="rgba(255,255,255,.06)";c.roundRect(x,y,420,145,20);c.fill();c.fillStyle="#aaa3ba";c.font="700 19px Arial";c.fillText(item[0].toUpperCase(),x+28,y+43);c.fillStyle=i%2?accent2:accent;c.font="800 48px Arial";c.fillText(item[1],x+28,y+105);});
 c.fillStyle="#aaa3ba";c.font="700 20px Arial";c.fillText("ЧАСТЫЕ СЛОВА",78,970);c.fillStyle="#f1eafa";c.font="600 25px Arial";(t.top_words||[]).slice(0,8).forEach((x,i)=>c.fillText(x[0]+" · "+fmt(x[1]),78+(i%2)*470,1030+Math.floor(i/2)*48));
 c.fillStyle="#8e879e";c.font="18px Arial";c.fillText("Твои сообщения. Твой год. Твоя история.",78,1250);
 canvas.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="telegram-wrapped-"+year+".png";a.click();URL.revokeObjectURL(url);},"image/png");
}
