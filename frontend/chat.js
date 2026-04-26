const API = 'http://localhost:3000';
let messages = [];

async function sendMessage() {
	const input = document.getElementById('userInput');
	const text = input.value.trim();
	if (!text) return;
	input.value = '';
	addMessage('user', text);
	messages.push({ role: 'user', content: text });
	const res = await fetch(`${API}/chat`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ messages })
	});
	const data = await res.json();
	addMessage('assistant', data.reply);
	await speak(data.reply);
	messages.push({ role: 'assistant', content: data.reply });
}

async function endDate() {
	if (messages.length < 4) {
		alert('Have a bit more conversation first!');
		return;
	}
	const res = await fetch(`${API}/analyze`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ messages })
	});
	const profile = await res.json();
	localStorage.setItem('profile', JSON.stringify(profile));
	setTimeout(() => {
		window.location.href = 'results.html';
	}, 100);
}

function addMessage(role, text) {
	const msgs = document.getElementById('messages');
	const div = document.createElement('div');
	div.className = `message ${role}`;
	div.textContent = text;
	msgs.appendChild(div);
	msgs.scrollTop = msgs.scrollHeight;
}

async function speak(text) {
	const res = await fetch(`${API}/speak`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ text })
	});
	const blob = await res.blob();
	const url = URL.createObjectURL(blob);
	const audio = new Audio(url);
	audio.play();
}

document.getElementById('userInput').addEventListener('keypress', (e) => {
	if (e.key === 'Enter') sendMessage();
});

window.onload = async () => {
	const opener = "Hey! I'm glad we could do this. So tell me, what's been the best part of your week so far?";
	addMessage('assistant', opener);
	await speak(opener);
	messages.push({ role: 'assistant', content: opener });
};
