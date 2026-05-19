const firebaseConfig = {
  apiKey: "AIzaSyDdDVSt5XQ1wJWWlgzSGX1P0cxMYuxw33M",
  authDomain: "mushroom-smart-farm.firebaseapp.com",
  databaseURL: "https://mushroom-smart-farm-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "mushroom-smart-farm",
  storageBucket: "mushroom-smart-farm.firebasestorage.app",
  messagingSenderId: "943871833138",
  appId: "1:943871833138:web:c141dce2bad21cb194782b"
};

if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);

window.db = firebase.database();
window.auth = firebase.auth();
window.LINE_WEBHOOK = "https://hook.us2.make.com/9x76k681tx4aufgsqicpr50dzmtdssls";