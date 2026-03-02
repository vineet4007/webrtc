const socket = io();

let localStream;
let peerConnections = {};

const config = {
    iceServers: [
        { urls: "stun:stun.l.google.com:19302" }
    ]
};

async function joinRoom() {

    const roomId = document.getElementById('roomInput').value;

    localStream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
    });

    document.getElementById('localVideo').srcObject = localStream;

    socket.emit('join-room', roomId);
}

socket.on('user-joined', async (userId) => {

    const pc = createPeerConnection(userId);

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    socket.emit('offer', { offer, to: userId });
});

socket.on('offer', async (data) => {

    const pc = createPeerConnection(data.from);

    await pc.setRemoteDescription(new RTCSessionDescription(data.offer));

    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);

    socket.emit('answer', { answer, to: data.from });
});

socket.on('answer', async (data) => {
    const pc = peerConnections[data.from];
    await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
});

socket.on('ice-candidate', async (data) => {
    const pc = peerConnections[data.from];
    if (data.candidate) {
        await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
    }
});

function createPeerConnection(userId) {

    const pc = new RTCPeerConnection(config);
    peerConnections[userId] = pc;

    localStream.getTracks().forEach(track => {
        pc.addTrack(track, localStream);
    });

    pc.ontrack = (event) => {
        document.getElementById('remoteVideo').srcObject = event.streams[0];
    };

    pc.onicecandidate = (event) => {
        if (event.candidate) {
            socket.emit('ice-candidate', {
                candidate: event.candidate,
                to: userId
            });
        }
    };

    return pc;
}