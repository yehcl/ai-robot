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

const HISTORY_KEY = "robotChatHistory";
const MAX_HISTORY = 200;

let chatHistory = [];
let isWaitingForReply = false;


/* ==========================================
   03. ESP32 裝置連線設定
   ========================================== */

// 請修改為你的 ESP32 實際 IP 位址
const ESP32_IP = "192.168.0.217";

const STATUS_API =
    "http://" + ESP32_IP + "/api/status";

// 每 5 秒檢查一次
const CONNECTION_INTERVAL = 5000;

// 請求逾時 3 秒
const CONNECTION_TIMEOUT = 3000;

let deviceOnline = false;
let currentConnectionState = "connecting";
let isCheckingConnection = false;
let connectionTimer = null;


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
            "正在等待測試回覆……";

        return;

    }

    if (currentEmotion === "unknown") {

        robotStatus.textContent =
            "裝置在線，等待情緒資料";

        return;

    }

    if (currentEmotion === "thinking") {

        robotStatus.textContent =
            "機器人正在思考……";

        return;

    }

    if (currentEmotion === "listening") {

        robotStatus.textContent =
            "機器人目前為聆聽表情";

        return;

    }

    if (currentEmotion === "sleepy") {

        robotStatus.textContent =
            "機器人目前為想睡表情";

        return;

    }

    robotStatus.textContent =
        "等待與你對話";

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
            "ESP32-S3 裝置狀態 API 回應正常";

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
   12. 檢查 ESP32 裝置及情緒狀態
   ========================================== */

async function checkDeviceConnection() {

    if (isCheckingConnection) {

        return;

    }

    isCheckingConnection = true;

    const controller =
        new AbortController();

    const timeoutId = setTimeout(function () {

        controller.abort();

    }, CONNECTION_TIMEOUT);

    try {

        const response = await fetch(

            STATUS_API,

            {

                method: "GET",

                cache: "no-store",

                signal: controller.signal

            }

        );

        if (!response.ok) {

            throw new Error(
                "HTTP Error: " + response.status
            );

        }

        const data = await response.json();

        if (
            data.online === true &&
            data.device === "ESP32-S3" &&
            data.version === "V14"
        ) {

            // 更新裝置連線狀態
            updateConnectionStatus("online");

            // 同步實體機器人的情緒
            updateRobotEmotion(
                data.face,
                data.emotion
            );

        } else {

            throw new Error(
                "裝置回傳資料不符合預期"
            );

        }

    } catch (error) {

        updateConnectionStatus("offline");

        if (error.name === "AbortError") {

            console.warn(
                "ESP32 連線檢查逾時"
            );

        } else {

            console.warn(
                "ESP32 連線檢查失敗：",
                error.message
            );

        }

    } finally {

        clearTimeout(timeoutId);

        isCheckingConnection = false;

    }

}


/* ==========================================
   13. 啟動自動連線及情緒監控
   ========================================== */

function startConnectionMonitor() {

    if (connectionTimer !== null) {

        clearInterval(connectionTimer);

    }

    updateConnectionStatus("connecting");

    // 啟動後立即同步
    checkDeviceConnection();

    // 每 5 秒同步裝置及情緒狀態
    connectionTimer = setInterval(

        checkDeviceConnection,

        CONNECTION_INTERVAL

    );

    console.log("裝置連線監控已啟動");

    console.log("情緒同步功能已啟動");

    console.log(
        "裝置狀態 API：" + STATUS_API
    );

}


window.addEventListener("online", function () {

    checkDeviceConnection();

});


window.addEventListener("offline", function () {

    updateConnectionStatus("offline");

});


document.addEventListener(
    "visibilitychange",
    function () {

        if (!document.hidden) {

            checkDeviceConnection();

        }

    }
);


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

    sendButton.disabled = waiting;

    messageInput.disabled = waiting;

    sendButton.textContent =
        waiting ? "等待中" : "傳送";

    // 只更新文字，不覆蓋實體機器人的情緒
    updateRobotStatusText();

}


/* ==========================================
   18. 模擬 AI 回覆
   ========================================== */

function getTestReply(message) {

    return new Promise(function (resolve) {

        setTimeout(function () {

            const reply =
                "我已收到你的訊息：「" +
                message +
                "」。這是 V14 網頁聊天功能的測試回覆。";

            resolve(reply);

        }, 1000);

    });

}


/* ==========================================
   19. 儲存聊天紀錄
   ========================================== */

function saveChatHistory() {

    try {

        localStorage.setItem(
            HISTORY_KEY,
            JSON.stringify(chatHistory)
        );

    } catch (error) {

        console.warn("聊天紀錄儲存失敗", error);

    }

}


/* ==========================================
   20. 新增聊天紀錄
   ========================================== */

function recordMessage(role, message) {

    const record = {

        role: role,

        message: message,

        timestamp: new Date().toISOString()

    };

    chatHistory.push(record);

    if (chatHistory.length > MAX_HISTORY) {

        chatHistory =
            chatHistory.slice(-MAX_HISTORY);

    }

    saveChatHistory();

    renderHistory();

}


/* ==========================================
   21. 載入聊天紀錄
   ========================================== */

function loadChatHistory() {

    try {

        const saved =
            localStorage.getItem(HISTORY_KEY);

        const parsed =
            saved ? JSON.parse(saved) : [];

        chatHistory = Array.isArray(parsed)

            ? parsed.filter(function (record) {

                return record &&
                    ["user", "ai"].includes(record.role) &&
                    typeof record.message === "string" &&
                    typeof record.timestamp === "string" &&
                    !isNaN(Date.parse(record.timestamp));

            }).slice(-MAX_HISTORY)

            : [];

    } catch (error) {

        console.warn("聊天紀錄讀取失敗", error);

        chatHistory = [];

    }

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

function renderHistory() {

    historyList.replaceChildren();

    if (chatHistory.length === 0) {

        const empty =
            document.createElement("p");

        empty.textContent =
            "目前尚無聊天紀錄。";

        historyList.appendChild(empty);

        return;

    }

    chatHistory.forEach(function (record) {

        const item =
            document.createElement("div");

        item.classList.add("history-item");

        item.style.padding = "12px";

        item.style.marginBottom = "10px";

        item.style.borderRadius = "12px";

        item.style.border = "1px solid currentColor";

        item.style.background =
            "var(--surface-alt, transparent)";

        const name =
            document.createElement("strong");

        name.textContent =
            record.role === "user"
                ? "👤 你"
                : "🤖 AI 助理";

        const time =
            document.createElement("div");

        time.textContent =
            formatHistoryTime(record.timestamp);

        time.style.fontSize = "12px";

        time.style.opacity = "0.7";

        time.style.marginTop = "4px";

        const content =
            document.createElement("p");

        content.textContent = record.message;

        content.style.whiteSpace = "pre-wrap";

        content.style.overflowWrap = "anywhere";

        content.style.marginTop = "8px";

        item.appendChild(name);

        item.appendChild(time);

        item.appendChild(content);

        historyList.appendChild(item);

    });

}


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


/* ==========================================
   25. 傳送聊天訊息
   ========================================== */

async function sendMessage() {

    if (isWaitingForReply) {

        return;

    }

    const message = messageInput.value.trim();

    if (message === "") {

        return;

    }

    addMessage("user", message);

    recordMessage("user", message);

    messageInput.value = "";

    resizeInput();

    setWaitingState(true);

    try {

        const reply =
            await getTestReply(message);

        addMessage("ai", reply);

        recordMessage("ai", reply);

    } catch (error) {

        console.error("聊天測試失敗", error);

        addMessage(
            "ai",
            "測試失敗，請重新傳送訊息。"
        );

    } finally {

        setWaitingState(false);

    }

}


/* ==========================================
   26. 聊天表單事件
   ========================================== */

chatForm.addEventListener("submit", function (event) {

    event.preventDefault();

    sendMessage();

});


/* ==========================================
   27. Enter 傳送訊息
   ========================================== */

messageInput.addEventListener("keydown", function (event) {

    if (event.isComposing || event.keyCode === 229) {

        return;

    }

    if (event.key === "Enter" && !event.shiftKey) {

        event.preventDefault();

        sendMessage();

    }

});


/* ==========================================
   28. 系統初始化
   ========================================== */

function initializeApp() {

    switchPage("chat");

    loadSavedStyle();

    loadSavedTheme();

    setWaitingState(false);

    resizeInput();

    loadChatHistory();

    renderHistory();

    restoreChatMessages();

    console.log("AI陪伴機器人 V14");

    console.log("JavaScript 初始化成功");

    console.log("頁面切換功能已啟動");

    console.log("網頁風格切換功能已啟動");

    console.log("深色／淺色模式切換功能已啟動");

    console.log("聊天功能已啟動（模擬測試模式）");

    console.log("聊天紀錄功能已啟動");

    console.log(
        "已載入 " +
        chatHistory.length +
        " 則聊天紀錄"
    );

    console.log(
        "已載入 " +
        emotionMap.length +
        " 種情緒表情"
    );

    // 啟動裝置連線及情緒同步
    startConnectionMonitor();

}


// 所有功能準備完成後執行初始化
initializeApp();