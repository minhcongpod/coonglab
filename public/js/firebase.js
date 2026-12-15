// Firebase project "coonglab": chỉ dùng Analytics để đếm lượt dùng. Tải sau khi app đã hiện,
// lỗi mạng hoặc bị chặn quảng cáo thì app vẫn chạy bình thường.
const firebaseConfig = {
  apiKey: 'AIzaSyCy6EoSV_8QR_8ldh6KdhsIYx_wDitQ8Cg',
  authDomain: 'coonglab.firebaseapp.com',
  projectId: 'coonglab',
  storageBucket: 'coonglab.firebasestorage.app',
  messagingSenderId: '889185743478',
  appId: '1:889185743478:web:c70b7a4e3bf47ea32c2557',
  measurementId: 'G-Y125JKQXPV',
};

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2';
let analytics = null;
let logEventFn = null;
const queue = [];

export function track(name, params = {}) {
  if (logEventFn && analytics) {
    try { logEventFn(analytics, name, params); } catch (e) { /* bỏ qua */ }
  } else if (queue.length < 50) queue.push([name, params]);
}

async function init() {
  if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') return;
  try {
    const { initializeApp } = await import(`${SDK}/firebase-app.js`);
    const { getAnalytics, logEvent, isSupported } = await import(`${SDK}/firebase-analytics.js`);
    if (!(await isSupported())) return;
    const app = initializeApp(firebaseConfig);
    analytics = getAnalytics(app);
    logEventFn = logEvent;
    queue.splice(0).forEach(([n, p]) => track(n, p));
  } catch (e) {
    /* không có analytics cũng không sao */
  }
}

setTimeout(init, 1500);
