import {initializeApp as initFirebase} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut, setPersistence, browserSessionPersistence} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {getDatabase, ref, onValue, push, set, serverTimestamp, query, limitToLast, get, update} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyAq4vV_mJCN_oC0_0-NvSpG0TlNc-IrNEc",
  authDomain: "ai-robot-9d92d.firebaseapp.com",
  databaseURL: "https://ai-robot-9d92d-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ai-robot-9d92d"
};
const app = initFirebase(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);
const root = "devices/robot_001";
let connected=false, deviceOnline=false, currentConnectionState="connecting";
let status=null, offset=0, busy=false, unsub=[], pendingStop=null, timer=null, session=0;
/* ==========================================
   AI陪伴機器人 V14
   JavaScript 互動功能
   4-4-7-B 情緒表情控制
   ========================================== */


/* ==========================================
   01. HTML 元件取得
   ========================================== */

const pages = document.querySelectorAll(".page");
const navButtons = document.querySelectorAll(".nav-button");

const themeToggle = document.getElementById("theme-toggle");
const styleSelect = document.getElementById("style-select");
const themeSelect = document.getElementById("theme-select");

const chatForm = document.getElementById("chat-form");
const messageInput = document.getElementById("message-input");
const chatMessages = document.getElementById("chat-messages");
const sendButton = document.getElementById("send-button");

const connectionStatus = document.getElementById("connection-status");
const robotFace = document.getElementById("robot-face");
const emotionText = document.getElementById("emotion-text");
const robotStatus = document.getElementById("robot-status");
const historyList = document.getElementById("history-list");


/* ==========================================
   02. 系統變數
   ========================================== */

const availableStyles = [
    "tech",
    "cute",
    "minimal"
];

const availableThemes = [
    "light",
    "dark"
];


const MAX_HISTORY = 200;

let chatHistory = [];
let isWaitingForReply = false;


/* ==========================================
   04. 12 種情緒表情對照表
   ========================================== */

const emotionMap = [

    {
        id: 0,
        name: "neutral",
        label: "平靜",
        face: "😐"
    },

    {
        id: 1,
        name: "happy",
        label: "開心",
        face: "😊"
    },

    {
        id: 2,
        name: "sad",
        label: "難過",
        face: "😢"
    },

    {
        id: 3,
        name: "angry",
        label: "生氣",
        face: "😠"
    },

    {
        id: 4,
        name: "surprised",
        label: "驚訝",
        face: "😲"
    },

    {
        id: 5,
        name: "thinking",
        label: "思考",
        face: "🤔"
    },

    {
        id: 6,
        name: "listening",
        label: "聆聽",
        face: "👂"
    },

    {
        id: 7,
        name: "sleepy",
        label: "想睡",
        face: "😴"
    },

    {
        id: 8,
        name: "excited",
        label: "興奮",
        face: "🤩"
    },

    {
        id: 9,
        name: "shy",
        label: "害羞",
        face: "☺️"
    },

    {
        id: 10,
        name: "confused",
        label: "困惑",
        face: "😕"
    },

    {
        id: 11,
        name: "comforting",
        label: "安慰",
        face: "🥰"
    }

];

let currentFace = null;
let currentEmotion = "unknown";


/* ==========================================
   05. 頁面切換功能
   ========================================== */

function switchPage(pageName) {

    pages.forEach(function (page) {

        const isActive =
            page.id === pageName + "-page";

        page.hidden = !isActive;

        page.classList.toggle("active", isActive);

    });

    navButtons.forEach(function (button) {

        const isActive =
            button.dataset.page === pageName;

        button.classList.toggle("active", isActive);

    });

    if (pageName === "chat") {

        scrollToBottom();

    }

    if (pageName === "history") {

        renderHistory();

    }

}


navButtons.forEach(function (button) {

    button.addEventListener("click", function () {

        switchPage(button.dataset.page);

        console.log(
            "切換頁面：" + button.dataset.page
        );

    });

});


/* ==========================================
   06. 網頁風格切換
   ========================================== */

function applyStyle(style) {

    if (!availableStyles.includes(style)) {

        style = "tech";

    }

    document.body.dataset.style = style;

    styleSelect.value = style;

    try {

        localStorage.setItem("robotStyle", style);

    } catch (error) {

        console.warn("無法儲存網頁風格", error);

    }

    console.log("目前網頁風格：" + style);

}


styleSelect.addEventListener("change", function () {

    applyStyle(styleSelect.value);

});


function loadSavedStyle() {

    let savedStyle = "tech";

    try {

        savedStyle =
            localStorage.getItem("robotStyle") || "tech";

    } catch (error) {

        console.warn("無法讀取網頁風格", error);

    }

    applyStyle(savedStyle);

}


/* ==========================================
   07. 深色／淺色模式切換
   ========================================== */

function applyTheme(theme) {

    if (!availableThemes.includes(theme)) {

        theme = "light";

    }

    document.body.dataset.theme = theme;

    themeSelect.value = theme;

    if (theme === "dark") {

        themeToggle.textContent = "☀️ 淺色模式";

    } else {

        themeToggle.textContent = "🌙 深色模式";

    }

    try {

        localStorage.setItem("robotTheme", theme);

    } catch (error) {

        console.warn("無法儲存顯示模式", error);

    }

    console.log("目前顯示模式：" + theme);

}


themeToggle.addEventListener("click", function () {

    const currentTheme =
        document.body.dataset.theme;

    const nextTheme =
        currentTheme === "dark" ? "light" : "dark";

    applyTheme(nextTheme);

});


themeSelect.addEventListener("change", function () {

    applyTheme(themeSelect.value);

});


function loadSavedTheme() {

    let savedTheme = "light";

    try {

        savedTheme =
            localStorage.getItem("robotTheme") || "light";

    } catch (error) {

        console.warn("無法讀取顯示模式", error);

    }

    applyTheme(savedTheme);

}


/* ==========================================
   08. 機器人情緒表情更新
   ========================================== */

function updateRobotEmotion(faceId, emotionName) {

    // 確認表情編號及情緒名稱正確
    const validFace =
        Number.isInteger(faceId) &&
        faceId >= 0 &&
        faceId < emotionMap.length;

    if (
        !validFace ||
        emotionMap[faceId].name !== emotionName
    ) {

        showUnknownEmotion();

        console.warn(
            "情緒資料不符合預期：",
            faceId,
            emotionName
        );

        return;

    }

    const emotion = emotionMap[faceId];

    const changed =
        currentFace !== emotion.id ||
        currentEmotion !== emotion.name;

    currentFace = emotion.id;
    currentEmotion = emotion.name;

    // 更新網頁表情
    robotFace.textContent = emotion.face;

    // 更新中文情緒名稱
    emotionText.textContent = emotion.label;

    // 設定情緒屬性，供未來 CSS 使用
    robotFace.dataset.emotion = emotion.name;
    robotFace.dataset.face = String(emotion.id);

    robotFace.title =
        "TJC page" + emotion.id +
        " / " + emotion.name;

    robotFace.style.opacity = "1";

    if (changed) {

        console.log(
            "情緒同步成功：" +
            "page" + emotion.id +
            " / " + emotion.name +
            " / " + emotion.label
        );

    }

    updateRobotStatusText();

}


/* ==========================================
   09. 離線及未知表情
   ========================================== */

function showOfflineEmotion() {

    currentFace = null;
    currentEmotion = "offline";

    robotFace.textContent = "😴";

    emotionText.textContent = "裝置離線";

    robotFace.dataset.emotion = "offline";

    delete robotFace.dataset.face;

    robotFace.style.opacity = "0.45";

    robotFace.title =
        "目前無法取得實體機器人情緒";

    updateRobotStatusText();

}


function showConnectingEmotion() {

    currentFace = null;
    currentEmotion = "connecting";

    robotFace.textContent = "🤖";

    emotionText.textContent = "等待同步";

    robotFace.dataset.emotion = "connecting";

    delete robotFace.dataset.face;

    robotFace.style.opacity = "0.7";

    robotFace.title =
        "正在等待 ESP32-S3 回應";

    updateRobotStatusText();

}


function showUnknownEmotion() {

    currentFace = null;
    currentEmotion = "unknown";

    robotFace.textContent = "🤖";

    emotionText.textContent = "情緒未知";

    robotFace.dataset.emotion = "unknown";

    delete robotFace.dataset.face;

    robotFace.style.opacity = "1";

    robotFace.title =
        "尚未取得有效情緒資料";

    updateRobotStatusText();

}


/* ==========================================
   10. 機器人狀態文字更新
   ========================================== */

function updateRobotStatusText() {

    if (currentConnectionState === "connecting") {

        robotStatus.textContent =
            "正在連接機器人……";

        return;

    }

    if (!deviceOnline) {

        robotStatus.textContent =
            "目前無法連接機器人";

        return;

    }

    if (isWaitingForReply) {

        robotStatus.textContent =
            "正在等待 AI 回覆……";

        return;

    }

    const messages = {
        STARTING: "正在初始化或校正麥克風",
        STANDBY: "等待語音觸發（麥克風持續偵測聲音）",
        LISTENING: "正在錄音，請繼續說話",
        THINKING: "正在處理語音、AI 回覆或同步復原",
        SPEAKING: "正在播放 AI 語音",
        ERROR: "裝置功能異常，請查看錯誤提示"
    };
    robotStatus.textContent = messages[status?.mode] || "裝置在線，尚未取得實際運作模式";

}


/* ==========================================
   11. 裝置連線狀態顯示
   ========================================== */

function updateConnectionStatus(state) {

    const previousState =
        currentConnectionState;

    currentConnectionState = state;

    deviceOnline = state === "online";

    connectionStatus.dataset.state = state;

    if (state === "online") {

        connectionStatus.textContent =
            "● 裝置已連線";

        connectionStatus.style.color =
            "#16a34a";

        connectionStatus.title =
            "Firebase 裝置狀態同步正常";

    } else if (state === "connecting") {

        connectionStatus.textContent =
            "● 正在連線……";

        connectionStatus.style.color =
            "#ca8a04";

        connectionStatus.title =
            "正在等待 ESP32-S3 回應";

        showConnectingEmotion();

    } else {

        connectionStatus.textContent =
            "● 裝置已離線";

        connectionStatus.style.color =
            "#ef4444";

        connectionStatus.title =
            "目前無法取得 ESP32-S3 回應";

        showOfflineEmotion();

    }

    if (previousState !== state) {

        console.log(
            "裝置連線狀態：" + state
        );

    }

    updateRobotStatusText();

}


/* ==========================================
   14. 聊天區自動捲動
   ========================================== */

function scrollToBottom() {

    chatMessages.scrollTop =
        chatMessages.scrollHeight;

}


/* ==========================================
   15. 新增聊天訊息
   ========================================== */

function addMessage(role, message) {

    const messageBox =
        document.createElement("div");

    messageBox.classList.add("message");

    if (role === "user") {

        messageBox.classList.add("user-message");

    } else {

        messageBox.classList.add("ai-message");

    }

    const messageName =
        document.createElement("span");

    messageName.classList.add("message-name");

    messageName.textContent =
        role === "user" ? "你" : "AI 助理";

    const messageText =
        document.createElement("p");

    messageText.textContent = message;

    messageText.style.whiteSpace = "pre-wrap";

    messageText.style.overflowWrap = "anywhere";

    messageBox.appendChild(messageName);

    messageBox.appendChild(messageText);

    chatMessages.appendChild(messageBox);

    scrollToBottom();

}


/* ==========================================
   16. 輸入框高度調整
   ========================================== */

function resizeInput() {

    messageInput.style.height = "auto";

    messageInput.style.height =
        Math.min(messageInput.scrollHeight, 120) + "px";

}


messageInput.addEventListener("input", function () {

    resizeInput();

});


/* ==========================================
   17. 等待 AI 回覆狀態
   ========================================== */

function setWaitingState(waiting) {

    isWaitingForReply = waiting;

    sendButton.disabled = waiting || deletingHistory || !deviceOnline || !connected;

    messageInput.disabled = waiting || deletingHistory || !deviceOnline || !connected;

    sendButton.textContent =
        waiting ? "等待中" : "傳送";

    // 只更新文字，不覆蓋實體機器人的情緒
    updateRobotStatusText();

}


/* ==========================================
   22. 日期及時間格式
   ========================================== */

function formatHistoryTime(timestamp) {

    return new Date(timestamp).toLocaleString(

        "zh-TW",

        {

            year: "numeric",

            month: "2-digit",

            day: "2-digit",

            hour: "2-digit",

            minute: "2-digit",

            second: "2-digit",

            hour12: false

        }

    );

}


/* ==========================================
   23. 顯示聊天紀錄
   ========================================== */

const selectedHistory = new Set();
let deletingHistory = false;
let pendingHistoryDelete;
const historyGroup = (id,v) => typeof v.requestId === "string" && v.requestId ? "request:"+v.requestId : "record:"+id;
function historyControls(){
  const groups = new Set(chatHistory.map(v=>historyGroup(v.id,v)));
  const disabled = deletingHistory || pendingHistoryDelete !== undefined;
  document.getElementById("history-selected").disabled = disabled || !selectedHistory.size;
  document.getElementById("history-all").disabled = disabled;
  const all = document.getElementById("history-select-all");
  all.disabled = disabled || !groups.size;
  all.checked = groups.size>0 && [...groups].every(k=>selectedHistory.has(k));
  historyList.querySelectorAll("button,input").forEach(e=>e.disabled=disabled);
}
function renderHistory(){
  historyList.replaceChildren();
  const groups = new Map();
  for(const v of chatHistory){const k=historyGroup(v.id,v);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(v);}
  for(const k of selectedHistory)if(!groups.has(k))selectedHistory.delete(k);
  for(const [k,records] of groups){
    const item=document.createElement("div");item.className="history-item history-group";
    const bar=document.createElement("div");bar.className="history-tools";
    const label=document.createElement("label"), check=document.createElement("input");check.type="checkbox";check.checked=selectedHistory.has(k);
    check.onchange=()=>{if(check.checked)selectedHistory.add(k);else selectedHistory.delete(k);historyControls();};
    label.append(check," 選取對話");
    const del=document.createElement("button");del.type="button";del.textContent="刪除這組";del.onclick=()=>deleteHistory(new Set([k]));bar.append(label,del);item.append(bar);
    for(const v of records){const name=document.createElement("strong");name.textContent=v.role==="user"?"👤 你":"🤖 AI 助理";const time=document.createElement("small");time.textContent=formatHistoryTime(v.timestamp);const content=document.createElement("p");content.textContent=v.message;item.append(name,time,content);}
    historyList.append(item);
  }
  if(!groups.size)historyList.textContent="目前尚無聊天紀錄。";
  historyControls();
}
function closeHistoryConfirm(){
  pendingHistoryDelete=undefined;
  document.getElementById("history-confirm").hidden=true;
  historyControls();
}
function deleteHistory(keys){
  const feedback=document.getElementById("history-feedback");
  if(deletingHistory){feedback.textContent="正在刪除，請稍候。";return;}
  if(!auth.currentUser||!connected){feedback.textContent="尚未登入或 Firebase 未連線，請重新連線後再試。";return;}
  if(busy||isWaitingForReply){feedback.textContent="注意：正在處理的對話可能在刪除後新增紀錄。";}else{feedback.textContent="請確認刪除範圍。";}
  pendingHistoryDelete=keys;
  document.getElementById("history-confirm-text").textContent=keys===null?"確定清除全部聊天紀錄？此操作無法復原。":"確定刪除選取的對話？此操作無法復原。";
  const panel=document.getElementById("history-confirm");panel.hidden=false;panel.scrollIntoView({block:"nearest"});historyControls();
}
document.getElementById("history-cancel").onclick=()=>{closeHistoryConfirm();document.getElementById("history-feedback").textContent="已取消刪除。";};
document.getElementById("history-confirm-delete").onclick=()=>{if(pendingHistoryDelete===undefined)return;const keys=pendingHistoryDelete;closeHistoryConfirm();executeHistoryDelete(keys);};
async function executeHistoryDelete(keys){
  const feedback=document.getElementById("history-feedback");
  if(deletingHistory||!connected||!auth.currentUser){feedback.textContent="目前無法刪除，請確認 Firebase 連線及登入狀態。";return;}
  const epoch=session, uid=auth.currentUser.uid;
  deletingHistory=true;historyControls();setWaitingState(isWaitingForReply);feedback.textContent="正在刪除…";
  try{
    const target=ref(db,root+"/history"), snap=await get(target), patch={};
    snap.forEach(child=>{if(keys===null||keys.has(historyGroup(child.key,child.val()||{})))patch[child.key]=null;});
    if(epoch!==session||auth.currentUser?.uid!==uid||!connected)throw new Error("連線或裝置狀態已改變，請重試");
    if(Object.keys(patch).length)await update(target,patch);
    if(epoch===session){selectedHistory.clear();feedback.textContent=`已刪除 ${Object.keys(patch).length} 筆訊息。`;}
  }catch(e){if(epoch===session)feedback.textContent="刪除失敗："+(e.code||e.message);}
  finally{if(epoch===session){deletingHistory=false;renderHistory();setWaitingState(isWaitingForReply);}}
}
document.getElementById("history-selected").onclick=()=>deleteHistory(new Set(selectedHistory));
document.getElementById("history-all").onclick=()=>deleteHistory(null);
document.getElementById("history-select-all").onchange=e=>{selectedHistory.clear();if(e.target.checked)chatHistory.forEach(v=>selectedHistory.add(historyGroup(v.id,v)));renderHistory();};

/* ==========================================
   24. 還原聊天畫面
   ========================================== */

function restoreChatMessages() {

    if (chatHistory.length === 0) {

        return;

    }

    chatMessages.replaceChildren();

    chatHistory.forEach(function (record) {

        addMessage(
            record.role,
            record.message
        );

    });

    scrollToBottom();

}



const el=id=>document.getElementById(id);
const loginPanel=el("login-panel"), appPanel=el("app"), loginError=el("login-error");
function refreshStatus(){
  const age=Date.now()+offset-Number(status?.lastSeen);
  const online=connected && status?.online===true && Number.isFinite(age) && age>=-10000 && age<30000;
  busy=online && status.busy===true;
  updateConnectionStatus(online?"online":"offline");
  if(online) updateRobotEmotion(status.face,status.emotion);
  setWaitingState(isWaitingForReply);
  historyControls();
  renderOperationMode();
}
const modeLabels = {STARTING:"啟動中",STANDBY:"待機中",LISTENING:"正在聆聽（錄音）",THINKING:"處理中",SPEAKING:"正在說話",ERROR:"系統異常"};
const errorLabels = {WIFI_ERROR:"網路或時間同步未就緒",MIC_INIT_ERROR:"麥克風系統初始化或復原失敗",MIC_READ_ERROR:"麥克風讀取異常",STT_ERROR:"語音辨識失敗",AI_ERROR:"AI 回覆失敗",TTS_ERROR:"語音合成失敗",AUDIO_ERROR:"音訊播放異常",SYNC_ERROR:"聊天紀錄同步失敗"};
function renderOperationMode(){
  const mode = deviceOnline ? status?.mode : null;
  const label = modeLabels[mode];
  const node = el("operation-mode");
  node.textContent = "運作狀態：" + (label || (deviceOnline ? "尚未取得" : "離線／等待同步"));
  node.dataset.mode = label ? mode : "UNKNOWN";
  const err = el("last-error");
  const error = deviceOnline ? status?.lastError : null;
  err.hidden = !error || error === "NONE";
  err.textContent = err.hidden ? "" : "最近一次異常：" + (errorLabels[error] || "未分類異常");
  el("firmware-version").textContent = deviceOnline ? (status?.version || "未回報") : "離線／等待同步";
}
function clearSession(){
  session++;
  selectedHistory.clear(); deletingHistory=false; closeHistoryConfirm(); document.getElementById("history-feedback").textContent="";
  unsub.forEach(fn=>fn()); unsub=[];
  if(pendingStop) pendingStop(); pendingStop=null;
  clearInterval(timer); timer=null;
  connected=false; status=null; busy=false; chatHistory=[];
  updateConnectionStatus("offline"); setWaitingState(false); renderOperationMode();
  chatMessages.replaceChildren(); renderHistory(); messageInput.value="";
}
function watch(path,fn){
  unsub.push(onValue(ref(db,path),snap=>fn(snap.val()),err=>{
    loginError.textContent="資料存取失敗："+err.code;
    robotStatus.textContent="資料存取失敗，請確認帳號權限";
  }));
}
function showHistory(data){
  chatHistory=Object.entries(data||{}).map(([id,v])=>({...v,id}))
    .filter(v=>["user","ai"].includes(v.role)&&typeof v.message==="string"&&Number.isFinite(v.timestamp))
    .sort((a,b)=>a.timestamp-b.timestamp||a.id.localeCompare(b.id)).slice(-200);
  chatMessages.replaceChildren();
  if(!chatHistory.length) addMessage("ai","你好！今天想聊些什麼呢？");
  else restoreChatMessages();
  renderHistory();
}
el("login-form").addEventListener("submit",async e=>{
  e.preventDefault(); el("login-button").disabled=true; loginError.textContent="";
  try {await setPersistence(auth,browserSessionPersistence); await signInWithEmailAndPassword(auth,el("login-email").value.trim(),el("login-password").value);}
  catch(e){loginError.textContent="登入失敗，請確認帳號、密碼及 Firebase 設定："+e.code;}
  finally{el("login-password").value="";el("login-button").disabled=false;}
});
el("logout-button").addEventListener("click",()=>signOut(auth).catch(()=>{robotStatus.textContent="登出失敗，請重試";}));
onAuthStateChanged(auth,user=>{
  clearSession(); loginPanel.hidden=!!user; appPanel.hidden=!user;
  if(!user)return;
  switchPage("chat");
  watch(".info/connected",v=>{connected=v===true;refreshStatus();});
  watch(".info/serverTimeOffset",v=>{offset=Number(v)||0;refreshStatus();});
  watch(root+"/status",v=>{status=v;refreshStatus();});
  unsub.push(onValue(query(ref(db,root+"/history"),limitToLast(200)),snap=>showHistory(snap.val()),err=>{historyList.textContent="無法讀取聊天紀錄："+err.code;}));
  timer=setInterval(refreshStatus,2000);
});
async function sendMessage(){
  const user=auth.currentUser, message=messageInput.value.trim(), epoch=session;
  if(!user||!connected||!deviceOnline||isWaitingForReply||deletingHistory||!message)return;
  if(new TextEncoder().encode(message).length>1024){robotStatus.textContent="訊息太長，請縮短至 1024 bytes 以內";return;}
  setWaitingState(true);
  const req=push(ref(db,root+"/requests"));
  let timeout;
  try{
    await set(req,{userId:user.uid,message,reply:"",emotion:"",state:"pending",createdAt:serverTimestamp(),completedAt:0});
    if(epoch!==session)return;
    messageInput.value="";resizeInput();addMessage("user",message);
    pendingStop=onValue(req,snap=>{
      if(epoch!==session)return;
      const v=snap.val();
      if(!v||!["completed","error","expired"].includes(v.state))return;
      clearTimeout(timeout);if(pendingStop)pendingStop();pendingStop=null;
      setWaitingState(false);
      if(v.state!=="completed") robotStatus.textContent=v.reply||"請求未完成";
    },err=>{clearTimeout(timeout);setWaitingState(false);robotStatus.textContent="請求讀取失敗："+err.code;});
    timeout=setTimeout(()=>{if(epoch!==session)return;if(pendingStop)pendingStop();pendingStop=null;setWaitingState(false);robotStatus.textContent="等待逾時，原請求可能仍在處理，請先查看紀錄。";},150000);
  }catch(e){if(epoch===session){setWaitingState(false);robotStatus.textContent="傳送失敗："+e.code;}}
}
chatForm.addEventListener("submit",e=>{e.preventDefault();sendMessage();});
messageInput.addEventListener("keydown",e=>{if(!e.isComposing&&e.keyCode!==229&&e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendMessage();}});
loadSavedStyle();loadSavedTheme();setWaitingState(false);
