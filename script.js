import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getDatabase, ref, push, set, onValue, remove, onChildAdded } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-database.js";
import { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { getStorage, ref as sRef, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-storage.js";

const firebaseConfig = { 
    apiKey: "AIzaSyAkNPcAd31DY-uprjdVvN72dsBs60QpVgg",
    authDomain: "onefamily-7dfeb.firebaseapp.com",
    databaseURL: "https://onefamily-7dfeb-default-rtdb.firebaseio.com",
    projectId: "onefamily-7dfeb",
    storageBucket: "onefamily-7dfeb.firebasestorage.app",
    messagingSenderId: "690649907453",
    appId: "1:690649907453:web:46d51cd1b893bc34e63e94"
};

const app = initializeApp(firebaseConfig);
const database = getDatabase(app);
const auth = getAuth(app);
const storage = getStorage(app);
const provider = new GoogleAuthProvider();

let selectedReply = null;
let mediaRecorder;
let audioChunks = [];

window.ingiaNaGoogle = () => signInWithPopup(auth, provider);
window.toggleMenu = () => {
    const s = document.getElementById('members-sidebar');
    s.style.left = s.style.left === "0px" ? "-300px" : "0px";
};

// --- VOICE RECORDING LOGIC ---
const recordBtn = document.getElementById('record-btn');
const statusLabel = document.getElementById('record-status');

const startRecording = async (e) => {
    e.preventDefault();
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaRecorder = new MediaRecorder(stream);
        audioChunks = [];
        mediaRecorder.ondataavailable = (event) => audioChunks.push(event.data);
        mediaRecorder.onstop = handleAudioUpload;
        mediaRecorder.start();
        statusLabel.style.display = 'block';
    } catch (err) { alert("Tafadhali ruhusu Mic kutumia feature hii."); }
};

const stopRecording = () => {
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
        mediaRecorder.stop();
        statusLabel.style.display = 'none';
    }
};

recordBtn.addEventListener('mousedown', startRecording);
recordBtn.addEventListener('mouseup', stopRecording);
recordBtn.addEventListener('touchstart', startRecording);
recordBtn.addEventListener('touchend', stopRecording);

async function handleAudioUpload() {
    const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
    const fileName = `voice/${auth.currentUser.uid}_${Date.now()}.webm`;
    const storageRef = sRef(storage, fileName);
    
    const snapshot = await uploadBytes(storageRef, audioBlob);
    const url = await getDownloadURL(snapshot.ref);
    
    const mData = { n: auth.currentUser.displayName, voice: url };
    if(selectedReply) mData.replyTo = selectedReply;
    push(ref(database, 'ujumbe'), mData);
    cancelReply();
}

// --- UTENDAJI MWINGINE ---
window.toggleExpand = (cardId) => {
    const card = document.getElementById(cardId);
    card.classList.toggle('expanded');
    const btn = card.querySelector('.expand-btn');
    btn.innerHTML = card.classList.contains('expanded') ? "✖" : "⛶";
};

window.prepareReply = (sender, message) => {
    selectedReply = { sender: sender, message: message };
    document.getElementById('reply-preview-area').style.display = 'block';
    document.getElementById('reply-to-user').innerText = "Reply to: " + sender;
    document.getElementById('reply-to-text').innerText = message.substring(0, 30) + "...";
};

window.cancelReply = () => {
    selectedReply = null;
    document.getElementById('reply-preview-area').style.display = 'none';
};

onAuthStateChanged(auth, (user) => {
    if (user) {
        document.getElementById('auth-container').style.display = 'none';
        document.getElementById('main-app').style.display = 'block';
        anzishaKazi(user);
    }
});

function anzishaKazi(user) {
    // Member list
    onValue(ref(database, 'members'), (s) => {
        const list = document.getElementById('members-list');
        list.innerHTML = "";
        Object.values(s.val() || {}).forEach(m => {
            list.innerHTML += `<div class="member-row"><img src="${m.p}" class="member-img"><span>${m.n}</span></div>`;
        });
    });

    // Chat Logic
    window.tumaUjumbe = () => {
        const inp = document.getElementById('chat-input');
        if(inp.value.trim() !== "") {
            const mData = { n: user.displayName, m: inp.value };
            if(selectedReply) mData.replyTo = selectedReply;
            push(ref(database, 'ujumbe'), mData);
            inp.value = ""; cancelReply();
        }
    };

    onChildAdded(ref(database, 'ujumbe'), (s) => {
        const d = s.val();
        const box = document.getElementById('chat-box');
        let rHTML = d.replyTo ? `<div class="reply-container"><strong>${d.replyTo.sender}</strong>: ${d.replyTo.message}</div>` : "";
        
        let msgContent = d.voice ? `<audio controls src="${d.voice}"></audio>` : d.m;
        
        box.innerHTML += `<div class="message-item" onclick="prepareReply('${d.n}', '${d.m || 'Voice Note'}')">
            ${rHTML} <strong>${d.n}</strong>: <br> ${msgContent}
        </div>`;
        box.scrollTop = box.scrollHeight;
    });

    // Kalenda & Salio (Zipo vilevile kama mwanzo)
    onValue(ref(database, 'salio'), (s) => { document.getElementById('salio-namba').innerText = "Tsh " + (s.val() || 0).toLocaleString(); });
    window.hifadhiTaarifa = () => { 
        const k = document.getElementById('kiasi').value; 
        if(k) set(ref(database, 'salio'), parseInt(k)); 
    };
}