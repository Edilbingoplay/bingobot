const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const crypto = require('crypto');
function verifyTelegramUser(initData, claimedUserId) {
  if (!initData || !process.env.BOT_TOKEN) return false;
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');
    if (!hash) return false;
    params.delete('hash');
    const dataCheckString = Array.from(params.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join('\n');
    const secretKey = crypto.createHmac('sha256', 'WebAppData').update(process.env.BOT_TOKEN).digest();
    const expectedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
    if (expectedHash !== hash) return false;
    const userObj = JSON.parse(params.get('user') || '{}');
    return String(userObj.id) === String(claimedUserId);
  } catch (e) {
    return false;
  }
}

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

const PORT = process.env.PORT || 3000;
const ADMIN_ID = 8334791462;
const TELEBIRR_NUMBER = '0984960995';
const APP_URL = 'https://' + 'bingobot-0vk4' + '.onrender.com';
const BOT_USERNAME = 'Edilbingosplaybot';

const REFERRAL_BONUS = 10;
const MIN_DEPOSIT_FOR_BONUS = 50;
const REQUIRED_CHANNEL = '@EdilBingosOfficial';




mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('✅ MongoDB Connected Successfully!'))
  .catch(err => console.error('❌ MongoDB Connection Error:', err));

const walletSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true },
  balance: { type: Number, default: 50 },
  referredBy: { type: String, default: '' },
  
    referralRewarded: { type: Boolean, default: false },
  hasDeposited: { type: Boolean, default: false },
  firstWithdrawDone: { type: Boolean, default: false },    lastDailyBonus: { type: Number, default: 0 }


});


const Wallet = mongoose.model('Wallet', walletSchema);
const usedTxSchema = new mongoose.Schema({ txId: { type: String, required: true, unique: true }, userId: String, createdAt: { type: Date, default: Date.now } });
const UsedTx = mongoose.model('UsedTx', usedTxSchema);
const DeviceLock = mongoose.model('DeviceLock', new mongoose.Schema({ deviceId: { type: String, unique: true }, ownerUserId: String, createdAt: { type: Date, default: Date.now } }));
const FinanceLog = mongoose.model('FinanceLog', new mongoose.Schema({ type: String, userId: String, amount: Number, createdAt: { type: Date, default: Date.now } }));
const PromoCode = mongoose.model('PromoCode', new mongoose.Schema({ code: { type: String, unique: true }, amount: Number, maxUses: Number, usedBy: [String], createdAt: { type: Date, default: Date.now } }));
const eventSchema = new mongoose.Schema({
  userId: { type: String, index: true },
  username: { type: String, default: '' },
  eventType: { type: String, required: true, index: true },
  meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  createdAt: { type: Date, default: Date.now, index: true }
});

const AnalyticsEvent = mongoose.model('AnalyticsEvent', eventSchema);

async function trackEvent(userId, username, eventType, meta = {}) {
  try {
    await AnalyticsEvent.create({
      userId: userId ? String(userId) : null,
      username: username || '',
      eventType,
      meta
    });
  } catch (err) {
    console.error('Analytics track error:', err.message);
  }
}



  

const userStates = new Map();
const pendingDeposits = new Set();
const pendingWithdrawAmount = new Map();
const pendingWithdrawals = new Set();

async function getWallet(id) {
  const k = String(id);
  return await Wallet.findOneAndUpdate(
    { userId: k },
    { $setOnInsert: { userId: k, balance: 50 } },
    { new: true, upsert: true }
  );
}


async function sendTgMessage(chatId, text, replyMarkup = undefined) {
    const tgUrl = 'https://' + 'api.telegram.org' + '/bot' + process.env.BOT_TOKEN + '/sendMessage';

  const body = {
    chat_id: chatId,
    text: text,
    parse_mode: 'Markdown'
  };
  if (replyMarkup) body.reply_markup = replyMarkup;

  await fetch(tgUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  }).catch(err => console.error('TG Error:', err));
}

const room = {
  phase: 'LOBBY',
  timer: 50,
  stake: 10,
  pot: 0,
  calledNumbers: [],
  pool: [],
  lockedCartelas: new Map(),
  winner: null,
  winners: [],
};

function resetRoomToLobby() {
  room.phase = 'LOBBY';
  room.timer = 60;
  room.pot = 0;
  room.calledNumbers = [];
  room.pool = [];
  room.lockedCartelas.clear();
  room.winner = null;
  room.winners = [];
}

const BOT_NAMES = [
  'Dawit_M', 'ናሆም', 'Henok_A', 'አለኸኝ', 'Bereket',
  'ሳሙኤል', 'Mikiyas', 'Robel_10', 'ዮሐንስ', 'Abebe',
  'ብሩክ', 'Kidus', 'Goytom', 'ዳንኤል', 'Eyob_B',
  'ታሪኩ', 'Natnael', 'ኤርሚያስ', 'Yonas', 'መስፍን',
  'Solomon', 'ቢኒያም', 'Temesgen', 'Abel_K', 'ፍቅሩ',
  'Fanuel', 'አማኑኤል', 'Surafel', 'ዘላለም', 'Tesfaye',
  'ሀብታሙ', 'Ermias_T', 'ገብሬ', 'Biniam_S', 'ተክሌ',
  'Yared', 'ጌታቸው', 'Kaleb', 'አብርሃም', 'Sami_G',
  'መኮንን', 'Henok_B', 'ታደሰ', 'Nahom_K', 'ፋሲል',
  'ሀጎስ', 'Haftom', 'ብርሃነ', 'Kibrom_T', 'ተስፋይ',
  'Mebrahtu', 'አረጋዊ', 'Tsegay_G', 'መዝገበ', 'Weldu',
  'ገብረመድህን', 'Filmon', 'ሃይለ', 'Berhe_A', 'ገብረኪዳን',
  'Bikila', 'ቶሎሳ', 'Gemechu', 'ጫላ', 'Bekele_T',
  'ለማ', 'Girma_A', 'ፈይሳ', 'Dereje', 'Abdi_M',
  'ታምራት', 'ደሳለኝ', 'Chala_K', 'Obsa', 'ጎሳዬ'
];



function getBotCartelaGrid(cartelaId) {
  let seed = cartelaId * 9301 + 49297;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const cols = [];
  for (let c = 0; c < 5; c++) {
    const min = c * 15 + 1;
    const nums = [];
    while (nums.length < 5) {
      const n = Math.floor(rand() * 15) + min;
      if (!nums.includes(n)) nums.push(n);
    }
    cols.push(nums);
  }
  cols[2].splice(2, 1, '*');
  const grid = Array(25).fill(0);
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      grid[r * 5 + c] = cols[c][r] === '*' ? 0 : cols[c][r];
    }
  }
  return grid;
}

function checkBotWin(grid, calledSet) {
  const lines = Array.of(
    Array.of(0, 1, 2, 3, 4), Array.of(5, 6, 7, 8, 9), Array.of(10, 11, 12, 13, 14), Array.of(15, 16, 17, 18, 19), Array.of(20, 21, 22, 23, 24),
    Array.of(0, 5, 10, 15, 20), Array.of(1, 6, 11, 16, 21), Array.of(2, 7, 12, 17, 22), Array.of(3, 8, 13, 18, 23), Array.of(4, 9, 14, 19, 24),
    Array.of(0, 6, 12, 18, 24), Array.of(4, 8, 12, 16, 20),
    Array.of(0, 4, 20, 24)
  );

  const wonLines = lines.filter(line => line.every(idx => idx === 12 || calledSet.has(grid[idx])));
  if (wonLines.length >= 2) {
    return Array.from(new Set(wonLines.flat()));
  }
  return null;
}

async function startCentralGame() {
  

  let validPot = 0;
  const userCounts = new Map();
  for (const [cid, info] of room.lockedCartelas.entries()) {
    if (String(info.userId).startsWith('bot_')) continue;
    userCounts.set(info.userId, (userCounts.get(info.userId) || 0) + 1);
  }

  for (const [uid, count] of userCounts.entries()) {
    const cost = count * room.stake;
    const w = await getWallet(uid);
    if (w.balance >= cost) {
      w.balance -= cost;
      await w.save();
      validPot += cost;
    } else {
      for (const [cid, info] of room.lockedCartelas.entries()) {
        if (info.userId === uid) room.lockedCartelas.delete(cid);
      }
    }
  }

  

  const shuffledNames = [...BOT_NAMES].sort(() => Math.random() - 0.5);
        let nameIdx = 0;
        let botsAdded = 0;
        while (botsAdded < 0 && room.lockedCartelas.size < 500) {
          const randomCid = Math.floor(Math.random() * 500) + 1;
          if (!room.lockedCartelas.has(randomCid)) {
            const botName = shuffledNames.at(nameIdx % shuffledNames.length);
            room.lockedCartelas.set(randomCid, {
              userId: 'bot_' + randomCid,
              userName: botName,
              isBot: true
            });
            nameIdx++;
            botsAdded++;
          }
        }

  

  const botCount = Array.from(room.lockedCartelas.values()).filter(v => String(v.userId).startsWith('bot_')).length;
  validPot += botCount * room.stake;

  room.phase = 'PLAYING';
          room.pot = Number((room.lockedCartelas.size * room.stake * 0.80).toFixed(2));


  room.calledNumbers = [];
  room.winner = null;
  room.winners = [];
  room.pool = Array.from({ length: 75 }, (_, i) => i + 1).sort(() => Math.random() - 0.5);
}
let tickCount = 0;
setInterval(async () => {
  tickCount++;
  if (room.phase === 'LOBBY') {
    const realPlayers = Array.from(room.lockedCartelas.values()).filter(v => !String(v.userId).startsWith('bot_')).length;

        if (!room.maxBotCards) {
      room.maxBotCards = Math.floor(Math.random() * 41) + 40;
    }

    if (true) {
      room.timer--;
      const currentBotCards = room.lockedCartelas.size - realPlayers;

      if (currentBotCards < room.maxBotCards && Math.random() < 0.80) {
        const bName = BOT_NAMES.at(Math.floor(Math.random() * BOT_NAMES.length));
        const cardsToTake = Math.floor(Math.random() * 3) + 1;


        for (let c = 0; c < cardsToTake; c++) {
          const cid = Math.floor(Math.random() * 350) + 1;
          if (!room.lockedCartelas.has(cid)) {
            room.lockedCartelas.set(cid, { userId: 'bot_' + bName, userName: bName, isBot: true });
          }
        }
      }

      if (room.timer <= 0) {
        room.maxBotCards = null;
        await startCentralGame();
      }
    } else {
      if (room.lockedCartelas.size > 0) room.lockedCartelas.clear();
      room.maxBotCards = null;
      room.timer = 25;
    }

  } else if (room.phase === 'PLAYING') {
    if (tickCount % 3 === 0) {
      if (room.pool.length > 0 && !room.winner) {
        room.calledNumbers.push(room.pool.pop());
        const calledSet = new Set(room.calledNumbers);
            const realWinners = Array.of();
          for (const [cid, info] of room.lockedCartelas.entries()) {
if (true) {

              const grid = getBotCartelaGrid(cid);
              const winIndices = checkBotWin(grid, calledSet);
              if (winIndices) {
                realWinners.push({ cid, info, grid, winIndices });
              }
            }
          }

          if (realWinners.length > 0) {
            const share = Math.floor(room.pot / realWinners.length);
            for (const rw of realWinners) {
              const wObj = {
                userId: rw.info.userId,
                userName: rw.info.userName,
                cartelaId: rw.cid,
                prize: share,
                grid: rw.grid,
                          winIndices: rw.winIndices,
          winningNumber: room.calledNumbers[room.calledNumbers.length - 1]

              };
              room.winners.push(wObj);
              if (rw.info.userId && rw.info.userId !== 'guest' && !String(rw.info.userId).startsWith('bot_')) {

                const wallet = await getWallet(rw.info.userId);
                wallet.balance += share;
                await wallet.save();
                const splitNote = realWinners.length > 1
                  ? 'ከ ' + realWinners.length + ' አሸናፊዎች ጋር ደራሹን ተካፍለው '
                  : 'በካርቴላ *#' + rw.cid + '* አሸንፈው ';
                await sendTgMessage(
                  rw.info.userId,
                  '🎉🏆 *እንኳን ደስ አለዎት ' + rw.info.userName + '!*\n\n' +
                  splitNote + '*' + share + ' ብር* ወደ ዋሌትዎ ገብቷል!\n💰 አዲስ ቀሪ ሒሳብ: *' + wallet.balance + ' ብር*'
                );
                const ADMIN_ID = process.env.ADMIN_ID || '8334791462';
                            const isHighAlert = (share >= 300 || wallet.balance >= 800);
                        const alertHeader = isHighAlert
                            ? '🚨🚨 *የደህንነት ማንቂያ (HIGH ALERT)!* 🚨🚨\n\n'
                            : '🏆 *ቢንጎ ተዘግቷል - አዲስ አሸናፊ!*\n\n';
                        const depTag = wallet.hasDeposited ? '✅ በዲፖዚት' : '⚠️ በነፃ ቦነስ';
                        await sendTgMessage(
                            ADMIN_ID,
                            alertHeader +
                            '👤 *ስም:* ' + rw.info.userName + '\n' +
                            '🆔 *መለያ ቁጥር (ID):* `' + rw.info.userId + '`\n' +
                            '🎫 *ካርቴላ:* #' + rw.cid + '\n' +
                            '💰 *ያሸነፈው ብር:* ' + share + ' ብር\n' +
                            '💳 *አዲስ ቀሪ ሒሳብ:* ' + wallet.balance + ' ብር (' + depTag + ')'
                        );
  
              }
            }
            room.winner = room.winners.at(0);
            room.phase = 'FINISHED';
            room.timer = 12;
          } else {
            for (const [cid, info] of room.lockedCartelas.entries()) {
              if (String(info.userId).startsWith('bot_')) {

                const grid = getBotCartelaGrid(cid);
                const winIndices = checkBotWin(grid, calledSet);
                if (winIndices) {
                  room.winner = {
                    userId: info.userId,
                    userName: String(info.userId) === String(ADMIN_ID) ? 'Sisay' : info.userName,
            winningNumber: null,



                    cartelaId: cid,
                    prize: room.pot,
                    grid,
                    winIndices
                  };
                  room.winners.push(room.winner);
                  room.phase = 'FINISHED';
                  room.timer = 12;
                  break;
                }
              }
            }
          }

            
    
      } else if (room.pool.length === 0 && !room.winner) {
        room.phase = 'FINISHED';
        room.timer = 12;
      }
    }

      
    } else if (room.phase === 'FINISHED') {
    room.timer--;
    if (room.timer <= 0) {
      const sleepCheck = await Wallet.findOne({ userId: 'SYSTEM_SLEEP' }).catch(() => null);
      if (sleepCheck && sleepCheck.firstWithdrawDone === true) {
        room.timer = 5;
        return;
      }
      resetRoomToLobby();
    }
  }
}, 1000);


app.get('/api/game/state/:userId', async (req, res) => {
  const uid = String(req.params.userId || '');
    const devId = String(req.query.dev || '').trim();
  if (devId && devId.startsWith('dev_') && uid && uid !== 'guest') {
    let lock = await DeviceLock.findOne({ deviceId: devId });
    if (!lock) {
      await DeviceLock.create({ deviceId: devId, ownerUserId: uid }).catch(() => {});
      } else if (lock.ownerUserId !== uid) {
        await Wallet.updateOne({ userId: uid, hasDeposited: { $ne: true } }, { $set: { balance: 0 } }).catch(() => {});
      }

  }

  const w = await getWallet(uid);
  const taken = Array.from(room.lockedCartelas.keys());
  const myCartelas = [];
  for (const [cid, info] of room.lockedCartelas.entries()) {
    if (info.userId === uid) myCartelas.push(cid);
  }
  const playersCount = room.lockedCartelas.size;
    const sleepCheck = await Wallet.findOne({ userId: 'SYSTEM_SLEEP' }).catch(() => null);
    const isMaint = Boolean(sleepCheck && sleepCheck.firstWithdrawDone === true);


  res.json({
    phase: room.phase,
    timer: room.timer,
    stake: room.stake,
    pot: room.pot,
    calledNumbers: room.calledNumbers,
    taken: taken,
    myCartelas: myCartelas,
    playersCount: playersCount,
    winner: room.winner,
    winners: room.winners,
    balance: w.balance,
          maintenance: isMaint

  });
  

});

app.post('/api/game/stake', (req, res) => {
  if (room.phase !== 'LOBBY') return res.status(400).json({ error: 'Game started' });
  const s = Number(req.body.stake);
  if (s === 10 || s === 10) room.stake = s;
  res.json({ stake: room.stake });
});

app.post('/api/cartelas/lock', async (req, res) => {
    const sleepCheck = await Wallet.findOne({ userId: 'SYSTEM_SLEEP' });
       if (sleepCheck && sleepCheck.firstWithdrawDone === true) return res.status(400).json({ error: '🛠️ ሲስተሙ በአጭር ጥገና ላይ ነው—ከጥቂት ደቂቃዎች በኋላ ይመለሱ!' });


  if (room.phase !== 'LOBBY') return res.status(400).json({ error: 'ጨዋታው ተጀምሯል! ቀጣዩን ዙር ይጠብቁ።' });
  const cid = Number(req.body.cartelaId);
  const uid = String(req.body.userId || '');
  const userName = String(req.body.userName || 'ተጫዋች');
  if (!cid || !uid) return res.status(400).json({ error: 'Invalid' });
    if (!verifyTelegramUser(req.headers['x-tg-init-data'], uid)) return res.status(401).json({ error: 'Unauthorized' });

  if (room.lockedCartelas.has(cid)) {

    return res.status(409).json({ error: 'ይህ ካርቴላ በሌላ ተጫዋች ተይዟል!' });
  }

  let myCount = 0;
  for (const info of room.lockedCartelas.values()) {
    if (info.userId === uid) myCount++;
  }
  if (myCount >= 3) return res.status(400).json({ error: 'እስከ 3 ካርቴላ ብቻ ነው የሚፈቀደው!' });

  const w = await getWallet(uid);
  if (w.balance < (myCount + 1) * room.stake) {
    return res.status(400).json({ error: 'በቂ ቀሪ ሒሳብ የለዎትም!' });
  }

  room.lockedCartelas.set(cid, { userId: uid, userName: userName });
  res.json({ locked: true });
});

app.post('/api/cartelas/release', (req, res) => {
  if (room.phase !== 'LOBBY') return res.status(400).json({ error: 'Locked' });
  const cid = Number(req.body.cartelaId);
  const uid = String(req.body.userId || '');
  if (room.lockedCartelas.get(cid)?.userId === uid) {
    room.lockedCartelas.delete(cid);
  }
  res.json({ released: true });
});

app.post('/api/game/win', async (req, res) => {
  if (room.phase !== 'PLAYING') return res.json({ accepted: false });

        const uid = String(req.body.userId || '');
      
      const cartelaId = Number(req.body.cartelaId || 0);
      const cartelaInfo = room.lockedCartelas.get(cartelaId);
      if (!cartelaInfo || String(cartelaInfo.userId) !== uid) {
        return res.json({ accepted: false, error: 'ይህንን ካርቴላ አልገዙትም!' });
      }

      const realName = (cartelaInfo.userName && cartelaInfo.userName !== 'ተጫዋች')
        ? cartelaInfo.userName
        : (req.body.userName && req.body.userName !== 'ተጫዋች' ? req.body.userName : 'ተጫዋች');

      const trueGrid = getBotCartelaGrid(cartelaId);
      const calledSet = new Set(room.calledNumbers);
      const winIndices = checkBotWin(trueGrid, calledSet);

      if (!winIndices) {
        return res.json({ accepted: false, error: 'ገና አልዘጉም! ትክክለኛ መስመር አልተሟላም።' });
      }

      const cardCols = Array.from({ length: 5 }, (_, c) =>
        Array.from({ length: 5 }, (_, r) => trueGrid[r * 5 + c])
      );



  if (!room.winners) room.winners = [];
  if (room.winners.some(w => w.userId === uid && w.cartelaId === cartelaId)) return res.json({ accepted: true });

  if (room.winners.length === 0) {
    room.winners.push({ userId: uid, userName: String(uid) === String(ADMIN_ID) ? 'Sisay' : realName,
 cartelaId: cartelaId,winningNumber: room.calledNumbers[room.calledNumbers.length - 1],
 cardCols: cardCols, winIndices: winIndices });

    setTimeout(async () => {
      const count = room.winners.length;
      const share = Math.floor(room.pot / count);
      for (const w of room.winners) {
        w.prize = share;
        const wallet = await getWallet(w.userId);
        wallet.balance += share;
        await wallet.save();

        if (w.userId && w.userId !== 'guest') {
          await sendTgMessage(
            w.userId,
            `🎉🏆 *እንኳን ደስ አለዎት ${w.userName}!*\n\n` +
            (count > 1 ? `ከ ${count} አሸናፊዎች ጋር ደራሹን ተካፍለው ` : `በካርቴላ *#${w.cartelaId}* አሸንፈው `) +
            `*${share} ብር* ወደ ዋሌትዎ ገብቷል!\n💰 አዲስ ቀሪ ሒሳብዎ: *${wallet.balance} ብር*`
          );
            // ለአድሚን (ለእርስዎ) መለያ ቁጥሩንና ያሸነፈውን ብር መላኪያ
        const ADMIN_ID = process.env.ADMIN_ID || '8334791462';
        await sendTgMessage(
          ADMIN_ID,
          `🏆 *ቢንጎ ተዘግቷል - አዲስ አሸናፊ!*\n\n` +
            `👤 *ስም:* ${w.userName}\n` +
            `🆔 *መለያ ቁጥር (ID):* \`${w.userId}\`\n` +
            `🎟 *ካርቴላ:* #${w.cartelaId}\n` +
            `💰 *ያሸነፈው ብር:* ${share} ብር\n` +
            `💳 *አዲስ ቀሪ ሒሳብ:* ${wallet.balance} ብር`
        );
      
        }
      }
      room.winner = room.winners.at(0);
      room.phase = 'FINISHED';
      room.timer = 12;
    }, 1500);

    return res.json({ accepted: true });
  }

  room.winners.push({ userId: uid, userName: realName, cartelaId: cartelaId, cardCols: cardCols, winIndices: winIndices });
  res.json({ accepted: true });
});

const mainKeyboard = {
  keyboard: [
    [{ text: '🎮 ጨዋታ ጀምር (Play Bingo)' }],
    [{ text: '💰 ቀሪ ሒሳብ' }, { text: '💳 ገንዘብ አስገባ' }],
        [{ text: '💸 ገንዘብ አውጣ' }, { text: '🤝 ሰው ጋብዝ (Invite)' }],
         [{ text: '🎁 ዕለታዊ ቦነስ (Daily Bonus)' }, { text: '👤 የእኔ መረጃ (My Stats)' }]
   

  ],
  resize_keyboard: true
};

const cancelKeyboard = {
  keyboard: [[{ text: '❌ ሰርዝ (Cancel)' }]],
  resize_keyboard: true
};

app.post('/webhook', async (req, res) => {
  if (req.body.callback_query) {
    const cb = req.body.callback_query;
    const cbChatId = cb.message?.chat?.id;
    const cbMsgId = cb.message?.message_id;
    const data = cb.data || '';
        const tgApi = 'https://' + 'api.telegram.org/bot' + process.env.BOT_TOKEN;


    if (cbChatId === ADMIN_ID) {
      const parts = data.split('_');
      const action = parts.at(0);
      const type = parts.at(1);
      const targetId = parts.at(2);
      const amt = Number(parts.at(3) || 0);

      if (action === 'app' && type === 'dep' && targetId && amt > 0) {
        const targetWallet = await getWallet(targetId);
        targetWallet.balance += amt;
              const preBal = targetWallet.balance - amt;
      const reqDep = preBal <= 300 ? 50 : preBal <= 500 ? 100 : preBal <= 700 ? 200 : 300;
      if (amt >= reqDep) targetWallet.hasDeposited = true;
            const bonusDoc = await Wallet.findOne({ userId: 'DEPOSIT_BONUS_PCT' }).catch(() => null);
        const activePct = bonusDoc ? Number(bonusDoc.balance || 0) : 0;
        const pctBonus = activePct > 0 ? Math.floor((amt * activePct) / 100) : 0;
        const defaultBonus = amt >= 500 ? 200 : (amt >= 300 ? 100 : 0);
        const depBonus = pctBonus > 0 ? pctBonus : defaultBonus;

            if (depBonus > 0) targetWallet.balance += depBonus;

        let bonusNote = '';
        if (amt >= MIN_DEPOSIT_FOR_BONUS && targetWallet.referredBy && !targetWallet.referralRewarded) {
          targetWallet.referralRewarded = true;
          const inviterWallet = await Wallet.findOneAndUpdate(
            { userId: targetWallet.referredBy },
            { $inc: { balance: REFERRAL_BONUS } },
            { new: true }
          );}
      await targetWallet.save();
      await FinanceLog.create({ type: 'dep', userId: String(targetId), amount: amt }).catch(() => {});

        pendingDeposits.delete(targetId);
                  const depBonusMsg = depBonus > 0 ? `\n🎁 የዲፖዚት ቦነስ: *+${depBonus} ብር* ተጨምሮልዎታል!` : '';
            await sendTgMessage(targetId, `🎉 *${amt} ብር* ወደ ዋሌትዎ ገብቷል!${depBonusMsg}\n💰 አሁን ያለዎት ቀሪ ሒሳብ: *${targetWallet.balance} ብር*`, mainKeyboard);

        await fetch(`${tgApi}/editMessageText`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: cbChatId, message_id: cbMsgId, text: `✅ ጸድቋል! ለተጫዋች ${targetId} ${amt} ብር ተጨምሯል።${bonusNote}` })
        });
      } else if (action === 'rej' && type === 'dep' && targetId) {
        pendingDeposits.delete(targetId);
        await sendTgMessage(targetId, `❌ የላኩት የገንዘብ ማስገቢያ ጥያቄ ውድቅ ተደርጓል። እባክዎ ትክክለኛውን የክፍያ መልዕክት ይላኩ።`, mainKeyboard);
        await fetch(`${tgApi}/editMessageText`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: cbChatId, message_id: cbMsgId, text: `❌ የ ${targetId} የገንዘብ ማስገቢያ ጥያቄ ውድቅ ተደርጓል።` })
        });
          } else if (action === 'app' && type === 'wd' && targetId && amt > 0) {
        pendingWithdrawals.delete(targetId);
                await Wallet.updateOne({ userId: String(targetId) }, { $set: { firstWithdrawDone: true } });
      await FinanceLog.create({ type: 'wd', userId: String(targetId), amount: amt }).catch(() => {});

        await sendTgMessage(targetId, `✅ የ *${amt} ብር* የገንዘብ ማውጫ ጥያቄዎ ተቀባይነት አግኝቶ በቴሌብር ተልኮልዎታል!`, mainKeyboard);
        await fetch(`${tgApi}/editMessageText`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: cbChatId, message_id: cbMsgId, text: `✅ ተከፍሏል! ለተጫዋች ${targetId} ${amt} ብር ተልኳል።` })
        });
      } else if (action === 'rej' && type === 'wd' && targetId && amt > 0) {
        pendingWithdrawals.delete(targetId);
        const targetWallet = await getWallet(targetId);
        targetWallet.balance += amt;
        await targetWallet.save();
        await sendTgMessage(targetId, `❌ የ *${amt} ብር* የገንዘብ ማውጫ ጥያቄዎ ስላልጸደቀ ብሩ ወደ ዋሌትዎ ተመልሷል።\n💰 አዲስ ሒሳብ: *${targetWallet.balance} ብር*`, mainKeyboard);

        await fetch(`${tgApi}/editMessageText`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: cbChatId, message_id: cbMsgId, text: `❌ ተሰርዟል! ለተጫዋች ${targetId} ${amt} ብር ወደ ዋሌቱ ተመልሷል።` })
        });
      }
    }
    await fetch(`${tgApi}/answerCallbackQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ callback_query_id: cb.id })
    });
    return res.sendStatus(200);
  }

  const msg = req.body.message;
  if (!msg) return res.sendStatus(200);


  const chatId = msg.chat.id;
  const uidStr = String(chatId);
  const userName = msg.from?.first_name || 'ተጫዋች';
  const text = (msg.text || '').trim();
  const w = await getWallet(chatId);
  const state = userStates.get(uidStr);
      if (text === '/sleep' && String(chatId) === String(ADMIN_ID))
 {
      await Wallet.updateOne({ userId: 999999999 }, { $set: { userName: 'ON' } }, { upsert: true });
      await sendTgMessage(chatId, '😴 *ቦቱ ለእረፍት ተዘግቷል (Sleep Mode ON)*\n\nሰርቨር ቢጠፋም እንኳ እርስዎ */open* እስካላሉ ድረስ ተዘግቶ ይቆያል።');
      return res.sendStatus(200);
    }
    if (text === '/open' && String(chatId) === String(ADMIN_ID)) {
      await Wallet.updateOne({ userId: 999999999 }, { $set: { userName: 'OFF' } }, { upsert: true });
      await sendTgMessage(chatId, '✅ *ቦቱ ተከፍቷል (Sleep Mode OFF)*\n\nተጫዋቾች አሁን መጠቀም ይችላሉ!');
      return res.sendStatus(200);
    }
      // 1. ብሮድካስት መላኪያ (/broadcast መልእክት)
    if (text.startsWith('/broadcast ') && String(chatId) === String(ADMIN_ID)) {
      const bcMsg = text.replace('/broadcast ', '').trim();
      const allUsers = await Wallet.find({ userId: { $nin: ['SYSTEM_SLEEP', '999999999', 'DEPOSIT_BONUS_PCT'] } });
      await sendTgMessage(chatId, `⏳ ለ ${allUsers.length} ተጫዋቾች መልእክት መላክ ተጀምሯል...`);
      let sentCount = 0;
      for (const u of allUsers) {
        if (!isNaN(Number(u.userId))) {
          await sendTgMessage(u.userId, bcMsg);
          sentCount++;
          await new Promise(r => setTimeout(r, 60));
        }
      }
      await sendTgMessage(chatId, `✅ ብሮድካስት ተጠናቋል! ለ *${sentCount}* ተጫዋቾች ደርሷል።`);
      return res.sendStatus(200);
    }

    // 2. በሆነ ቀን ለሁሉም ልዩ ቦነስ መስጠት (/giftall 20)
    if (text.startsWith('/giftall ') && String(chatId) === String(ADMIN_ID)) {
      const giftAmt = Number(text.split(' ')[1]) || 0;
      if (giftAmt > 0) {
        const allUsers = await Wallet.find({ userId: { $nin: ['SYSTEM_SLEEP', '999999999', 'DEPOSIT_BONUS_PCT'] } });
        let giftedCount = 0;
        for (const u of allUsers) {
          if (!isNaN(Number(u.userId))) {
            u.balance += giftAmt;
            await u.save();
            await sendTgMessage(u.userId, `🎁 *ልዩ የቀን ቦነስ!* 🎁\n\nዛሬ ከ Edil Bingos *${giftAmt} ብር* ልዩ ስጦታ ተበርክቶልዎታል!\n💰 አዲስ ቀሪ ሒሳብ: *${u.balance} ብር*`);
            giftedCount++;
            await new Promise(r => setTimeout(r, 60));
          }
        }
        await sendTgMessage(chatId, `✅ ለ *${giftedCount}* ተጫዋቾች የ *${giftAmt} ብር* ልዩ ቦነስ ተሰጥቷል!`);
      }
      return res.sendStatus(200);
    }

    // 3. በሆነ ቀን የዲፖዚት ቦነስ መክፈትና መዝጋት (/depbonus 50 ወይም /depbonus 0)
    if (text.startsWith('/depbonus ') && String(chatId) === String(ADMIN_ID)) {
      const pct = Number(text.split(' ')[1]) || 0;
      await Wallet.updateOne({ userId: 'DEPOSIT_BONUS_PCT' }, { $set: { balance: pct } }, { upsert: true });
      if (pct > 0) {
        await sendTgMessage(chatId, `🔥 *የዲፖዚት ቦነስ ተከፍቷል!*\n\nከአሁን ጀምሮ ገንዘብ ለሚያስገቡ ተጫዋቾች *${pct}% ተጨማሪ ቦነስ* ይሰጣቸዋል። ለመዝጋት \`/depbonus 0\` ይላኩ።`);
      } else {
        await sendTgMessage(chatId, `🛑 *ልዩ የዲፖዚት ቦነስ ተዘግቷል!* ወደ መደበኛው ተመልሷል።`);
      }
      return res.sendStatus(200);
    }


    if (String(chatId) !== String(ADMIN_ID)) {
      const sleepDoc = await Wallet.findOne({ userId: 999999999 });
      if (sleepDoc && sleepDoc.userName === 'ON') {
        await sendTgMessage(chatId, '😴 *ሰላም ውድ የ Edil Bingos ተጫዋቾች!*\n\nቦታችን ለጥቂት ሰዓታት ለእረፍት ተዘግቷል። ጠዋት ተመልሰን እንገናኛለን! 🙏');
        return res.sendStatus(200);
      }
    }

  if (REQUIRED_CHANNEL && chatId !== ADMIN_ID) {
    try {
      const tgApi = 'https://' + 'api.telegram.org/bot' + process.env.BOT_TOKEN;
      const memberRes = await fetch(`${tgApi}/getChatMember?chat_id=${encodeURIComponent(REQUIRED_CHANNEL)}&user_id=${chatId}`);
      const memberData = await memberRes.json();
      const status = memberData?.result?.status;
      if (!memberData.ok || !['member', 'administrator', 'creator'].includes(status)) {
        if (text.startsWith('/start ')) {
          const refId = text.split(' ').at(1)?.trim() || '';
          if (refId && refId !== uidStr && !w.referredBy && !w.referralRewarded) {
            w.referredBy = refId;
            await w.save();
          }
        }
        const chClean = REQUIRED_CHANNEL.replace('@', '');
        await fetch(`${tgApi}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text: `⚠️ *ቦቱን ለመጠቀም መጀመሪያ ቻናላችንን ይቀላቀሉ!*\n\nከታች ያለውን አዝራር ተጭነው ቻናሉን **Join** ካደረጉ በኋላ **/start** የሚለውን ይጫኑ።`,
            parse_mode: 'Markdown',
            reply_markup: {
              inline_keyboard: [[{ text: '📢 ቻናሉን ተቀላቀል (Join Channel)', url: 'https://' + 't.me/' + chClean }]]
            }
          })
        });
        return res.sendStatus(200);
          } else if (w.referredBy && !w.referralRewarded) {
          w.referralRewarded = true;
          await w.save();
          const refWallet = await getWallet(w.referredBy);
          refWallet.balance += REFERRAL_BONUS;
          await refWallet.save();
          await sendTgMessage(w.referredBy, `🎉 *እንኳን ደስ አለዎት!*\n\nየጋበዙት ሰው ቻናላችንን ስለተቀላቀለ *${REFERRAL_BONUS} ብር* የሪፈራል ቦነስ ወደ ዋሌትዎ ገብቷል!\n💰 አዲስ ቀሪ ሂሳብ: *${refWallet.balance} ብር*`);
        }
      } catch (e) {}
    }

    if (text === '/sleep' && chatId === ADMIN_ID) {
      await Wallet.updateOne({ userId: 'SYSTEM_SLEEP' }, { $set: { userName: 'ON' } }, { upsert: true });
      await sendTgMessage(chatId, '😴 *ቦቱ ለእረፍት ተዘግቷል (Sleep Mode ON)*\n\nሰርቨር ቢጠፋም እንኳ እርስዎ */open* እስካላሉ ድረስ ተዘግቶ ይቆያል።');
      return res.sendStatus(200);
    }
    if (text === '/open' && chatId === ADMIN_ID) {
      await Wallet.updateOne({ userId: 'SYSTEM_SLEEP' }, { $set: { userName: 'OFF' } }, { upsert: true });
      await sendTgMessage(chatId, '✅ *ቦቱ ተከፍቷል (Sleep Mode OFF)*\n\nተጫዋቾች አሁን መጠቀም ይችላሉ!');
      return res.sendStatus(200);
    }
    if (String(chatId) !== String(ADMIN_ID)) {
      const sleepDoc = await Wallet.findOne({ userId: 'SYSTEM_SLEEP' });
      if (sleepDoc && sleepDoc.userName === 'ON') {
        await sendTgMessage(chatId, '😴 *ሰላም ውድ የ Edil Bingos ተጫዋቾች!*\n\nቦታችን ለጥቂት ሰዓታት ለእረፍት ተዘግቷል። ጠዋት ተመልሰን እንገናኛለን! 🙏');
        return res.sendStatus(200);
      }
    }

  if (text === '❌ ሰርዝ (Cancel)') {
    userStates.delete(uidStr);
    pendingWithdrawAmount.delete(uidStr);
    await sendTgMessage(chatId, '✅ ሂደቱ ተሰርዟል። ወደ ዋናው ሜኑ ተመልሰዋል።', mainKeyboard);
    return res.sendStatus(200);
  }
  if (text === '/stats' && chatId === ADMIN_ID) {
    const allWallets = await Wallet.find({});
    const totalUsers = allWallets.length;
    const totalBalance = allWallets.reduce((sum, u) => sum + (u.balance || 0), 0);
    const activePlayers = Array.from(room.lockedCartelas.values()).filter(v => !String(v.userId).startsWith('bot_')).length;
    await sendTgMessage(
      chatId,
      `📊 *የቦቱ አጠቃላይ መረጃ (Stats)*\n\n` +
      `👥 ጠቅላላ ተጫዋቾች: *${totalUsers}*\n` +
      `💰 በዋሌት ያለ ጠቅላላ ብር: *${totalBalance} ብር*\n` +
      `🎮 አሁን በጨዋታ ላይ ያሉ: *${activePlayers} ተጫዋቾች*\n` +
      `🏆 የአሁኑ ዙር ደራሽ: *${room.pot} ብር*`
    );
    return res.sendStatus(200);
  }
    if (text === '/refstats' && chatId === ADMIN_ID) {
      const totalInvitedUsers = await Wallet.countDocuments({ referredBy: { $ne: '' } });
      const rewardedUsers = await Wallet.countDocuments({ referralRewarded: true });
      const totalBonusPaid = rewardedUsers * REFERRAL_BONUS;
      await sendTgMessage(
        chatId,
        `📊 *የሪፈራል አጠቃላይ ሪፖርት (Referral Stats)*\n\n` +
        `👥 በሪፈራል የገቡ ጠቅላላ ተጫዋቾች: *${totalInvitedUsers}*\n` +
        `✅ ቦነስ የተከፈለባቸው (50+ ብር ያስገቡ): *${rewardedUsers}*\n` +
        `💰 ጠቅላላ የተከፈለ የሪፈራል ቦነስ: *${totalBonusPaid} ብር*`
      );
      return res.sendStatus(200);
    }
    if (text.includes('ዕለታዊ ቦነስ') || text === '/daily') {
    const nowMs = Date.now();
    const lastMs = Number(w.lastDailyBonus || 0);
    const dayMs = 24 * 60 * 60 * 1000;
    if (nowMs - lastMs < dayMs) {
      const rem = dayMs - (nowMs - lastMs);
      const hrs = Math.floor(rem / (60 * 60 * 1000));
      const mins = Math.floor((rem % (60 * 60 * 1000)) / (60 * 1000));
      await sendTgMessage(chatId, `⏳ *የዛሬውን ዕለታዊ ቦነስ ቀድመው ወስደዋል!*\n\nእባክዎ ከ *${hrs} ሰዓት ከ ${mins} ደቂቃ* በኋላ ተመልሰው ይውሰዱ።`, mainKeyboard);
      return res.sendStatus(200);
    }
    w.balance += 5;
    w.lastDailyBonus = nowMs;
    await w.save();
    await sendTgMessage(chatId, `🎁 *እንኳን ደስ አለዎት! የዛሬውን 5 ብር ዕለታዊ ቦነስ አግኝተዋል!*\n\n💰 አዲስ ቀሪ ሒሳብዎ: *${w.balance} ብር*`, mainKeyboard);
    return res.sendStatus(200);
  }
    if (text.includes('የእኔ መረጃ') || text === '/mystats') {
    const invitedCount = await Wallet.countDocuments({ referredBy: String(chatId) });
    const reqDep = w.balance <= 300 ? 50 : w.balance <= 500 ? 100 : w.balance <= 700 ? 200 : 300;
    const depStatus = w.hasDeposited
      ? '✅ ዲፖዚት አድርገዋል (ገንዘብ ማውጣት ይችላሉ)'
      : `⚠️ ገንዘብ ለማውጣት ቢያንስ *${reqDep} ብር* ዲፖዚት ያስፈልግዎታል`;
    await sendTgMessage(
      chatId,
      `👤 *የእኔ መረጃ (My Stats)*\n\n` +
      `🆔 *መለያ ቁጥር (ID):* \`${chatId}\`\n` +
      `💰 *ቀሪ ሒሳብ:* *${w.balance} ብር*\n` +
      `🤝 *የጋበዟቸው ሰዎች:* *${invitedCount} ሰዎች*\n` +
      `💳 *የወጪ ሁኔታ:* ${depStatus}`,
      mainKeyboard
    );
    return res.sendStatus(200);
  }

  if (text.startsWith('/newcode ') && String(chatId) === String(ADMIN_ID)) {
    const p = text.trim().split(/\s+/);
    const code = String(p[1] || '').toUpperCase();
    const amount = Number(p[2]);
    const maxUses = Number(p[3]);
    if (!code || isNaN(amount) || amount <= 0 || isNaN(maxUses) || maxUses <= 0) {
      await sendTgMessage(chatId, `⚠️ ትክክለኛ አጻጻፍ:\n\`/newcode ኮድ ብር የሰው_ብዛት\`\nምሳሌ: \`/newcode EDIL20 20 15\``);
      return res.sendStatus(200);
    }
    await PromoCode.findOneAndUpdate({ code }, { $set: { amount, maxUses, usedBy: [] } }, { upsert: true });
    await sendTgMessage(chatId, `🎟️ *አዲስ ፕሮሞ ኮድ ተፈጥሯል!*\n\n• ኮድ: \`${code}\`\n• ሽልማት: *${amount} ብር*\n• ለመጀመሪያዎቹ: *${maxUses} ሰዎች*\n\nይህንን ኮድ ቻናልዎ ላይ መለጠፍ ይችላሉ!`);
    return res.sendStatus(200);
  }

  const cleanCode = text.trim().toUpperCase();
  if (/^[A-Z0-9]{4,15}$/.test(cleanCode)) {
    const promo = await PromoCode.findOne({ code: cleanCode });
    if (promo) {
      if (promo.usedBy.includes(String(chatId))) {
        await sendTgMessage(chatId, `⚠️ ይህንን ፕሮሞ ኮድ (\`${cleanCode}\`) ቀድመው ተጠቅመውበታል!`, mainKeyboard);
        return res.sendStatus(200);
      }
      if (promo.usedBy.length >= promo.maxUses) {
        await sendTgMessage(chatId, `❌ ይቅርታ! የዚህ ፕሮሞ ኮድ (\`${cleanCode}\`) የመጠቀሚያ ገደብ (${promo.maxUses} ሰዎች) አልቋል!`, mainKeyboard);
        return res.sendStatus(200);
      }
      promo.usedBy.push(String(chatId));
      await promo.save();
      w.balance += promo.amount;
      await w.save();
      await sendTgMessage(chatId, `🎉 *እንኳን ደስ አለዎት! ፕሮሞ ኮድ (${cleanCode}) ተቀባይነት አግኝቷል!*\n\n🎁 የተጨመረ ቦነስ: *${promo.amount} ብር*\n💰 አዲስ ቀሪ ሒሳብዎ: *${w.balance} ብር*`, mainKeyboard);
      return res.sendStatus(200);
    }
  }
  if (text === '/codes' && String(chatId) === String(ADMIN_ID)) {
    const codes = await PromoCode.find({}).sort({ createdAt: -1 });
    if (!codes.length) {
      await sendTgMessage(chatId, `🎟️ ምንም የተፈጠረ ፕሮሞ ኮድ የለም።`);
      return res.sendStatus(200);
    }
    let msg = `🎟️ *ያሉ ፕሮሞ ኮዶች ዝርዝር:*\n\n`;
    for (const c of codes) {
      msg += `• \`${c.code}\` — *${c.amount} ብር* (${c.usedBy.length}/${c.maxUses} ሰዎች ተጠቅመዋል)\n`;
    }
    msg += `\nለማጥፋት: \`/delcode ኮድ\``;
    await sendTgMessage(chatId, msg);
    return res.sendStatus(200);
  }

  if (text.startsWith('/delcode ') && String(chatId) === String(ADMIN_ID)) {
    const code = text.replace('/delcode ', '').trim().toUpperCase();
    const del = await PromoCode.findOneAndDelete({ code });
    await sendTgMessage(chatId, del ? `🗑️ ፕሮሞ ኮድ \`${code}\` ተሰርዟል!` : `⚠️ ኮድ \`${code}\` አልተገኘም።`);
    return res.sendStatus(200);
  }

  if (text === '/lock' && String(chatId) === String(ADMIN_ID)) {
    await Wallet.findOneAndUpdate({ userId: 'SYSTEM_SLEEP' }, { $set: { firstWithdrawDone: true } }, { upsert: true });
    await sendTgMessage(chatId, `🔒 *ሲስተሙ ተቆልፏል (Maintenance Mode ON)!*\n\nተጫዋቾች ለጊዜው ካርቴላ መያዝ አይችሉም። ለመክፈት \`/unlock\` ይላኩ።`);
    return res.sendStatus(200);
  }

  if (text === '/unlock' && String(chatId) === String(ADMIN_ID)) {
    await Wallet.findOneAndUpdate({ userId: 'SYSTEM_SLEEP' }, { $set: { firstWithdrawDone: false } }, { upsert: true });
    await sendTgMessage(chatId, `🔓 *ሲስተሙ ተከፍቷል (Live Mode ON)!*\n\nተጫዋቾች አሁን በመደበኛ ሁኔታ መጫወት ይችላሉ።`);
    return res.sendStatus(200);
  }

    if (text === '/report' && String(chatId) === String(ADMIN_ID)) {

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const logs = await FinanceLog.find({});
    let tDep = 0, tWd = 0, wDep = 0, wWd = 0, aDep = 0, aWd = 0;
    for (const l of logs) {
      if (l.type === 'dep') {
        aDep += l.amount;
        if (l.createdAt >= sevenDaysAgo) wDep += l.amount;
        if (l.createdAt >= startOfToday) tDep += l.amount;
      } else if (l.type === 'wd') {
        aWd += l.amount;
        if (l.createdAt >= sevenDaysAgo) wWd += l.amount;
        if (l.createdAt >= startOfToday) tWd += l.amount;
      }
    }
    const rpt = `📊 *የገቢ እና ወጪ ሪፖርት (Edil Bingo)*\n\n` +
      `📅 *የዛሬ (Today):*\n• ገቢ (Deposit): *${tDep} ብር*\n• ወጪ (Withdraw): *${tWd} ብር*\n• የተጣራ ትርፍ: *${tDep - tWd} ብር*\n\n` +
      `📆 *የ 7 ቀናት (Last 7 Days):*\n• ገቢ (Deposit): *${wDep} ብር*\n• ወጪ (Withdraw): *${wWd} ብር*\n• የተጣራ ትርፍ: *${wDep - wWd} ብር*\n\n` +
      `💰 *ጠቅላላ (All Time):*\n• ገቢ (Deposit): *${aDep} ብር*\n• ወጪ (Withdraw): *${aWd} ብር*\n• የተጣራ ትርፍ: *${aDep - aWd} ብር*`;
    await sendTgMessage(chatId, rpt);
    return res.sendStatus(200);
  }


    if (text === '/users' && chatId === ADMIN_ID) {
    const topUsers = await Wallet.find({ userId: { $not: /^bot_/, $ne: 'SYSTEM_SLEEP' } }).sort({ balance: -1 }).limit(20);
    let listMsg = `📋 *ከፍተኛ ሂሳብ ያላቸው 20 እውነተኛ ተጫዋቾች:*\n\n`;
    topUsers.forEach((u, i) => {
      listMsg += `${i + 1}. \`${u.userId}\` — *${u.balance} ብር*\n`;
    });
    await sendTgMessage(chatId, listMsg);
    return res.sendStatus(200);
  }

  if (text.startsWith('/info ') && chatId === ADMIN_ID) {
    const targetId = text.split(' ').at(1)?.trim();
    if (!targetId) return res.sendStatus(200);
    const uw = await Wallet.findOne({ userId: targetId });
    if (!uw) {
      await sendTgMessage(chatId, `⚠️ ተጫዋች \`${targetId}\` አልተገኘም።`);
      return res.sendStatus(200);
    }
    let tgName = 'አልታወቀም';
    try {
      const r = await fetch('https://' + 'api.telegram.org' + '/bot' + process.env.BOT_TOKEN + '/getChat?chat_id=' + targetId);
      const d = await r.json();
      if (d.ok && d.result) {
        tgName = [d.result.first_name, d.result.last_name].filter(Boolean).join(' ') + (d.result.username ? ` (@${d.result.username})` : '');
      }
    } catch (e) {}
    const txs = await UsedTx.find({ userId: targetId }).sort({ createdAt: -1 });
    const invitedCount = await Wallet.countDocuments({ referredBy: targetId });
    const txList = txs.length > 0 ? txs.map(t => `\`${t.txId}\``).join(', ') : 'ምንም የለም';
    const infoMsg = `🔍 *የተጫዋች ዝርዝር መረጃ*\n\n` +
      `👤 ስም: *${tgName}*\n` +
      `🆔 ID: \`${targetId}\`\n` +
      `💰 ቀሪ ዋሌት: *${uw.balance} ብር*\n` +
      `💳 ዲፖዚት አድርጓል?: *${uw.hasDeposited ? 'አዎ ✅' : 'አይ ❌'}*\n` +
      `🧾 የገቡ Tx ID (${txs.length}): ${txList}\n` +
      `👥 የጋበዛቸው ሰዎች: *${invitedCount}*`;
    await sendTgMessage(chatId, infoMsg);
    return res.sendStatus(200);
  }


  if (text.startsWith('/broadcast ') && chatId === ADMIN_ID) {
    const broadcastMsg = text.slice(11).trim();
    if (!broadcastMsg) return res.sendStatus(200);
    const allWallets = await Wallet.find({});
    await sendTgMessage(chatId, `⏳ መልዕክቱ ለ *${allWallets.length}* ተጫዋቾች እየተላከ ነው...`);
    let sentCount = 0;
    for (const u of allWallets) {
      if (u.userId && !String(u.userId).startsWith('bot_')) {
        try {
          await sendTgMessage(u.userId, `📢 *ማስታወቂያ ከEdil Bingos:*\n\n${broadcastMsg}`);
          sentCount++;
        } catch (e) {}
      }
    }
    await sendTgMessage(chatId, `✅ ማስታወቂያው ለ *${sentCount}* ተጫዋቾች በተሳካ ሁኔታ ተልኳል!`);
    return res.sendStatus(200);
  }

  if (text.startsWith('/add ') && chatId === ADMIN_ID) {
    const parts = text.split(' ');
    const targetId = String(parts.at(1) || '');
    const amt = Number(parts.at(2));

    if (targetId && Number.isFinite(amt) && amt >= 50 && amt <= 500) {
          const targetWallet = await getWallet(targetId);
      targetWallet.balance += amt;

      let bonusNote = '';
      if (amt >= MIN_DEPOSIT_FOR_BONUS && targetWallet.referredBy && !targetWallet.referralRewarded) {
        targetWallet.referralRewarded = true;
        const inviterWallet = await Wallet.findOneAndUpdate(
          { userId: targetWallet.referredBy },
          { $inc: { balance: REFERRAL_BONUS } },
          { new: true }
        );
        if (inviterWallet) {
          bonusNote = `\n🎁 ለጋባዡ (${targetWallet.referredBy}) የ *${REFERRAL_BONUS} ብር* ቦነስ ተሰጥቷል።`;
          await sendTgMessage(
            targetWallet.referredBy,
            `🎉 የጋበዙት ተጫዋች ${amt} ብር ስላስገባ የ *${REFERRAL_BONUS} ብር* ሪፈራል ቦነስ አግኝተዋል!\n💰 አዲስ ሒሳብ: *${inviterWallet.balance} ብር*`
          );
        }
      }

      await targetWallet.save();
      pendingDeposits.delete(targetId);
      await sendTgMessage(ADMIN_ID, `✅ ለተጫዋች \`${targetId}\` *${amt} ብር* ተጨምሯል።\nአዲስ ሒሳብ: *${targetWallet.balance} ብር*${bonusNote}`);
      await sendTgMessage(targetId, `🎉 *${amt} ብር* ወደ ዋሌትዎ ገብቷል!\n💰 አሁን ያለዎት ቀሪ ሒሳብ: *${targetWallet.balance} ብር*`, mainKeyboard);

    } else {
      await sendTgMessage(ADMIN_ID, '⚠️ አጠቃቀም: `/add USER_ID 100` (መጠኑ ከ50 እስከ 500 ብር መሆን አለበት)');
    }
    return res.sendStatus(200);
  }
    if (text.startsWith('/deduct ') && chatId === ADMIN_ID) {
      const parts = text.split(' ').filter(Boolean);
      const targetId = parts.at(1);
      const amt = Number(parts.at(2));
      if (!targetId || isNaN(amt) || amt <= 0) {
        await sendTgMessage(chatId, '⚠️ ትክክለኛ አጻጻፍ፦ `/deduct [UserID] [Amount]`\nምሳሌ፦ `/deduct 8334791462 50`');
        return res.sendStatus(200);
      }
      const targetWallet = await getWallet(targetId);
      if (targetWallet.balance < amt) {
        await sendTgMessage(chatId, `⚠️ ተጫዋቹ በቂ ሒሳብ የለውም። አሁን ያለው ሒሳብ: *${targetWallet.balance} ብር*`);
        return res.sendStatus(200);
      }
      targetWallet.balance -= amt;
      await targetWallet.save();
      await sendTgMessage(chatId, `✅ ከተጫዋች \`${targetId}\` ላይ *${amt} ብር* ተቀንሷል።\n💰 አዲስ ቀሪ ሒሳብ: *${targetWallet.balance} ብር*`);
      await sendTgMessage(targetId, `ℹ️ ከዋሌትዎ ላይ *${amt} ብር* ተቀንሷል።\n💰 አዲስ ቀሪ ሒሳብ: *${targetWallet.balance} ብር*`, mainKeyboard);
      return res.sendStatus(200);
    }
    if (text === '/sleep' && chatId === ADMIN_ID) {
      await Wallet.updateOne({ userId: 'SYSTEM_SLEEP' }, { $set: { userName: 'ON' } }, { upsert: true });
      await sendTgMessage(chatId, '😴 *ቦቱ ለእረፍት ተዘግቷል (Sleep Mode ON)*\n\nሰርቨር ቢጠፋም እንኳ እርስዎ */open* እስካላሉ ድረስ ተዘግቶ ይቆያል።');
      return res.sendStatus(200);
    }
    if (text === '/open' && chatId === ADMIN_ID) {
      await Wallet.updateOne({ userId: 'SYSTEM_SLEEP' }, { $set: { userName: 'OFF' } }, { upsert: true });
      await sendTgMessage(chatId, '✅ *ቦቱ ተከፍቷል (Sleep Mode OFF)*\n\nተጫዋቾች አሁን መጠቀም ይችላሉ!');
      return res.sendStatus(200);
    }
    if (String(chatId) !== String(ADMIN_ID)) {

      const sleepDoc = await Wallet.findOne({ userId: 'SYSTEM_SLEEP' });
      if (sleepDoc && sleepDoc.userName === 'ON') {
        await sendTgMessage(chatId, '😴 *ሰላም ውድ የ Edil Bingos ተጫዋቾች!*\n\nቦታችን ለጥቂት ሰዓታት ለእረፍት ተዘግቷል። ጠዋት ተመልሰን እንገናኛለን! 🙏');
        return res.sendStatus(200);
      }
    }

      if (text.startsWith('/start') || text === '/play' || text === '🎮 ጨዋታ ጀምር (Play Bingo)') {

    userStates.delete(uidStr);
    pendingWithdrawAmount.delete(uidStr);
              if (text.startsWith('/start ')) {
        const refId = text.split(' ').at(1)?.trim() || '';
        if (refId && refId !== uidStr && !w.referredBy && !w.referralRewarded) {
          w.referredBy = refId;
          await w.save();
        }
      }

    const playMarkup = {
      inline_keyboard: [
        [{ text: '🎮 ቢንጎ ይጫወቱ (Play Bingo)', web_app: { url: APP_URL + '?uid=' + chatId } }]
      ]
    };
    await sendTgMessage(
      chatId,
      `🎲 እንኳን ወደ *Edil Bingos* በደህና መጡ፣ ${userName}!\n\n💰 ቀሪ ሒሳብዎ: *${w.balance} ብር*\n🎯 መደብ: *10 ብር*\n\nጨዋታውን ለመጀመር ከታች ያለውን ቁልፍ ይንኩ፦`,
      playMarkup);
            if (text.startsWith('/start')) {

      await sendTgMessage(chatId, 'ከታች ያሉትን አማራጮች መጠቀም ይችላሉ 👇', mainKeyboard);
    }
  } else if (text === '/balance' || text === '💰 ቀሪ ሒሳብ') {
    userStates.delete(uidStr);
    await sendTgMessage(chatId, `💰 የእርስዎ ቀሪ ሒሳብ (Balance): *${w.balance} ብር* ነው።`, mainKeyboard);
  } else if (text === '/deposit' || text === '💳 ገንዘብ አስገባ') {
    if (pendingDeposits.has(uidStr)) {
      await sendTgMessage(
        chatId,
        '⏳ *ያስገቡት የገንዘብ ጥያቄ ገና በመረጋገጥ ላይ ነው!*\n\nየላኩት ገንዘብ ወደ ዋሌትዎ ሳይገባ ድጋሚ ገቢ ማድረግ አይችሉም። እባክዎ ትንሽ ይጠብቁ።',
        mainKeyboard
      );
      return res.sendStatus(200);
    }

    userStates.set(uidStr, 'WAITING_DEPOSIT');
    const depositMarkup = {
      keyboard: [
        [{ text: '50 ብር' }, { text: '100 ብር' }],
        [{ text: '200 ብር' }, { text: '500 ብር' }],
        [{ text: '❌ ሰርዝ (Cancel)' }]
      ],
      resize_keyboard: true
    };
    await sendTgMessage(
      chatId,
                `💳 *ገንዘብ ለማስገባት (Deposit)*\n` +
          `📌 ዝቅተኛ፦ *50 ብር*\n\n` +
          `📱 *በቴሌብር (Telebirr):* \`${TELEBIRR_NUMBER}\`\n` +
        `🏦 *በሲቢኢ ብር (CBE Birr):* \`0985054430\`\n` +
        `*(ቁጥሮቹን ሲነኳቸው በቀጥታ Copy ይሆናሉ)*\n\n` +
        `📩 *ገንዘቡን ካስገቡ በኋላ ከቴሌብር ወይም ከCBE Birr የሚደርስዎትን የማረጋገጫ ቴክስት (SMS) ሙሉ በሙሉ ኮፒ (Copy) አድርገው እዚህ ይላኩልን፦*\n\n` +
        `⚠️ የሚያጋጥምዎት የክፍያ ችግር ካለ በዚህ @EdilBingosSupport የእርዳታ አገልግሎት አካውንት በኩል ማውራት ይችላሉ!`,


      depositMarkup
    );
        } else if (text.includes('ሰው ጋብዝ') || text === '/invite') {
      userStates.delete(uidStr);
      const totalInvited = await Wallet.countDocuments({ referredBy: uidStr });
      const rewardedInvited = await Wallet.countDocuments({ referredBy: uidStr, referralRewarded: true });
      const totalEarned = rewardedInvited * REFERRAL_BONUS;
         const cleanBotUser = (BOT_USERNAME || '').replace('@', '').trim();
        const inviteLink = 'https://t.me/' + cleanBotUser + '?start=' + uidStr;
        const shareText = encodeURIComponent('ኑ አብረን Edil Bingo እንጫወትና ቦነስ እናግኝ!');
        const shareUrl = 'https://t.me/share/url?url=' + encodeURIComponent(inviteLink) + '&text=' + shareText;
 




        await sendTgMessage(
          chatId,
          `🤝 *ጓደኞችዎን ይጋብዙና ቦነስ ያግኙ!*\n\n` +
                  `የጋበዙት ሰው ቻናላችንን ሲቀላቀል የ *${REFERRAL_BONUS} ብር* ቦነስ ወዲያውኑ ወደ ሒሳብዎ ይገባል!\n\n` +

          `📊 *የእርስዎ የሪፈራል ሪፖርት:-*\n` +
          `👥 የተጋበዙ ሰዎች: *${totalInvited}*\n` +
          `✅ ቦነስ ያስገኙ: *${rewardedInvited}*\n` +
          `💰 ጠቅላላ ያገኙት ቦነስ: *${totalEarned} ብር*\n\n` +
            `🔗 የእርስዎ መጋበዣ ሊንክ:\n${inviteLink}`,

          {
            inline_keyboard: [
              [{ text: '📤 ለጓደኞቾ ይላኩ (Share)', url: shareUrl }]
            ]
          }
        );
 
        } else if (text === '/stats' && uidStr === String(ADMIN_ID)) {
        const allUsers = await Wallet.find({});
        const totalUsers = allUsers.length;
        const totalBalance = allUsers.reduce((sum, u) => sum + (Number(u.balance) || 0), 0);
        await sendTgMessage(
          chatId,
          '📊 *የአድሚን ሪፖርት (Admin Stats)*\n\n' +
          '👥 ጠቅላላ ተጫዋቾች: *' + totalUsers + '*\n' +
          '💰 የሁሉም ተጫዋቾች ቀሪ ሂሳብ: *' + totalBalance + ' ብር*'
        );

      } else if (text.startsWith('/broadcast ') && uidStr === String(ADMIN_ID)) {
        const broadcastMsg = text.slice(11).trim();
        if (broadcastMsg) {
          const allUsers = await Wallet.find({});
          let sentCount = 0;
          await sendTgMessage(chatId, '⏳ መልእክቱ ለ ' + allUsers.length + ' ተጫዋቾች እየተላከ ነው...');
          for (const u of allUsers) {
            if (u.userId && !String(u.userId).startsWith('bot_')) {
              try {
                await sendTgMessage(u.userId, '📢 *ማስታወቂያ*\n\n' + broadcastMsg);
                sentCount++;
              } catch (e) {}
            }
          }
          await sendTgMessage(chatId, '✅ መልእክቱ በተሳካ ሁኔታ ለ *' + sentCount + '* ተጫዋቾች ተልኳል!');
        }


  
  } else if (text === '/withdrawal' || text === '💸 ገንዘብ አውጣ') {
              if (pendingWithdrawals.has(uidStr)) {
        await sendTgMessage(
          chatId,
          '⏳ *ቀድሞ የላኩት የገንዘብ ማውጣት ጥያቄ በመታየት ላይ ነው።*\nእባክዎ እስኪጸድቅልዎት ወይም እስኪጠናቀቅ ይጠብቁ!',
          mainKeyboard
        );
        return res.sendStatus(200);
      }

          const reqDep = w.balance <= 300 ? 50 : w.balance <= 500 ? 100 : w.balance <= 700 ? 200 : 300;
    if (w.hasDeposited === false) {
      await sendTgMessage(
        chatId,
        `⚠️ *በነፃ ቦነስ ያሸነፉትን ገንዘብ ወጪ ለማድረግ መጀመሪያ ቢያንስ ${reqDep} ብር ዲፖዚት (ገንዘብ ማስገባት) ያስፈልግዎታል!*\n\n💰 የአሁን ቀሪ ሂሳብዎ: *${w.balance} ብር*\n📌 የሚጠየቅ ዝቅተኛ ዲፖዚት: *${reqDep} ብር*\n\n💡 *${reqDep} ብር* ካስገቡ በኋላ 50 ብር በዋሌትዎ ተቀማጭ ሆኖ ከዚያ በላይ ያለውን ቀሪ ሒሳብ (ከ100 ብር ጀምሮ) ማውጣት ይችላሉ::`,
        mainKeyboard
      );
      return res.sendStatus(200);
    }


      const reserve = (w.hasDeposited === true && !w.firstWithdrawDone) ? 50 : 0;
      const maxWithdrawable = w.balance - reserve;
      if (maxWithdrawable < 100) {
        await sendTgMessage(
          chatId,
          reserve > 0
            ? `⚠️ *ዝቅተኛው ማውጣት የሚቻለው 100 ብር ሲሆን 50 ብር በዋሌትዎ ተቀማጭ ሆኖ መቅረት ስላለበት ቢያንስ 150 ብር ሊኖርዎት ይገባል።*\n💰 የአሁን ቀሪ ሒሳብዎ: *${w.balance} ብር*`
            : `⚠️ *ዝቅተኛው ማውጣት የሚቻለው መጠን 100 ብር ነው።*\n💰 የአሁን ቀሪ ሒሳብዎ: *${w.balance} ብር*`,
          mainKeyboard
        );
      } else {
        userStates.set(uidStr, 'WAITING_WITHDRAW');
        const withdrawMarkup = {
          keyboard: [
            [{ text: '100 ብር' }, { text: `ሙሉውን (${maxWithdrawable} ብር)` }],
            [{ text: '❌ ሰርዝ (Cancel)' }]
          ],
          resize_keyboard: true
        };
        await sendTgMessage(
          chatId,
          `💸 *ገንዘብ ወጪ ማድረጊያ (Withdrawal)*\n\n` +
          `💰 ዋሌትዎ ላይ ያለ ቀሪ ሒሳብ: *${w.balance} ብር*\n` +
          (reserve > 0 ? `🔒 ለመጀመሪያ ጊዜ ተቀማጭ የሚቀር: *50 ብር*\n` : ``) +
          `📌 ማውጣት የሚችሉት: *ከ100 ብር እስከ ${maxWithdrawable} ብር* ብቻ ነው።\n\n` +
          `የሚያወጡትን የብር መጠን በቁጥር ይጻፉ ወይም ከታች ይምረጡ፦`,
          withdrawMarkup
        );
     

    }
  } else if (state === 'WAITING_DEPOSIT') {
        const cleanText = String(text || '').trim();
          const txMatch = cleanText.match(/(?:txn\s*id|transaction\s*(?:id|no|number)|እንቅስቃሴ\s*ቁጥርዎ?|ቁጥርዎ?|ቁጥር|መለያ)[\s:.-]*([A-Z0-9]{6,20})/i)
        || cleanText.match(/(?:receipt\/|TID=)([A-Z0-9]{6,20})/i)
        || cleanText.match(/\b(?:FT|TX|TB|DL|B)[A-Z0-9]{6,18}\b/i)
        || cleanText.match(/\b[A-Z0-9]{10,16}\b/);

      const telebirrLast4 = String(TELEBIRR_NUMBER || '').replace(/\D/g, '').slice(-4);
      const cbeLast4 = '4430';
      const noSpaceText = cleanText.replace(/\s+/g, '');
         const isFakeReceiverSms = /ተቀብለዋል|received|credited/i.test(cleanText);
      const hasTelebirrWord = !isFakeReceiverSms && /telebirr|ቴሌብር|cbe\s*birr|cbebirr|ሲቢኢ|etb|br\.|birr|transaction|txn|transfer|ተላልፏል|ልከዋል|sent/i.test(cleanText);

      const hasMyAccount = (telebirrLast4 && noSpaceText.includes(telebirrLast4))
        || noSpaceText.includes(cbeLast4)
        || /abraraw\s*tsegaw/i.test(cleanText);

      if (!txMatch || !hasTelebirrWord || !hasMyAccount) {
        await sendTgMessage(
          chatId,
          `⚠️ *ትክክለኛ የቴሌብር (Telebirr) ወይም የCBE Birr የማረጋገጫ ኤስኤምኤስ (SMS) አይደለም!*\n\n` +
          `እባክዎ መጀመሪያ ወደ *${TELEBIRR_NUMBER}* (Telebirr) ወይም *0985054430* (CBE Birr) ገንዘብ ካስገቡ በኋላ የሚደርስዎትን **ሙሉ የማረጋገጫ መልእክት (SMS)** Copy አድርገው ይላኩ፦`
        );
        return res.sendStatus(200);
      }

      const numMatch = cleanText.match(/(\d+(?:\.\d+)?)\s*(?:ብር|ETB|Birr|Br\.?)/i) || cleanText.match(/\b\d+\.\d{2}\b/);
      const amt = numMatch ? Math.floor(Number(numMatch[1] || numMatch[0])) : 0;


      if (amt < 50 || amt > 500) {
        await sendTgMessage(chatId, '⚠️ በአንድ ጊዜ ማስገባት የሚቻለው *ዝቅተኛ 50 ብር* እና *ከፍተኛ 500 ብር* ብቻ ነው! እባክዎ ትክክለኛ መጠን ያለው መልእክት ይላኩ፦');
        return res.sendStatus(200);
      }

      const txId = (txMatch[1] || txMatch[0]).toUpperCase();
      const alreadyUsed = await UsedTx.findOne({ txId });
      if (alreadyUsed) {
        await sendTgMessage(
          chatId,
          `🚫 *ይህ የክፍያ መልእክት (Transaction ID: ${txId}) ቀድሞ ጥቅም ላይ ውሏል!*\n\nእባክዎ አዲስ የክፍያ ማረጋገጫ መልእክት ብቻ ይላኩ፦`
        );
        return res.sendStatus(200);
      }
      await UsedTx.create({ txId, userId: uidStr });


          pendingDeposits.add(uidStr);
      const info = text || 'የደረሰኝ ፎቶ ተልኳል';
      const validAmt = (amt >= 50 && amt <= 500) ? amt : 50;
      const depButtons = {
        inline_keyboard: [[
          { text: `✅ አጽድቅ (${validAmt} ብር)`, callback_data: `app_dep_${chatId}_${validAmt}` },
          { text: '❌ ሰርዝ (Reject)', callback_data: `rej_dep_${chatId}_0` }
        ]]
      };
        if (msg.photo) {
          const fileId = msg.photo.at(-1).file_id;
await fetch('https:api//telegram.org' + BOT_TOKEN + '/sendPhoto', {

            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: ADMIN_ID, photo: fileId, caption: '🧾 ደረሰኝ ከ ' + userName + ' (ID: ' + chatId + ')' })
          }).catch(() => {});
        }
await sendTgMessage(
        ADMIN_ID,
        `🔔 *አዲስ የገንዘብ ማስገባት ጥያቄ (50-500 ብር)!*\n👤 ተጫዋች: ${userName} (ID: \`${chatId}\`)\n📝 መልእክት: ${info}\n\nበአንድ ንኪኪ ለማጽደቅ ከታች ያለውን ይጫኑ (ወይም \`/add ${chatId} ${validAmt}\`)፦`,
        depButtons
      );

    userStates.delete(uidStr);
    await sendTgMessage(
      chatId,
      '✅ መረጃዎ ለአድሚን ተልኳል። ገንዘቡ ወደ ዋሌትዎ እስኪገባ ድረስ ትንሽ ይጠብቁ!',
      mainKeyboard
    );
  } else if (state === 'WAITING_WITHDRAW') {

      if (w.hasDeposited === false) {
        userStates.delete(uidStr);
        await sendTgMessage(chatId, '⚠️ በነፃ ቦነስ ያሸነፉትን ገንዘብ ወጪ ለማድረግ መጀመሪያ ቢያንስ 50 ብር ዲፖዚት ማድረግ ያስፈልግዎታል!', mainKeyboard);
        return res.sendStatus(200);
      }

      const reserve = (w.hasDeposited === true && !w.firstWithdrawDone) ? 50 : 0;
      const maxWithdrawable = Math.max(0, w.balance - reserve);
      let amt = 0;
      if (text.startsWith('ሙሉውን')) {
        amt = maxWithdrawable;
      } else {
        const cleaned = text.replace(/ብር/g, '').trim();
        if (!/^\d+$/.test(cleaned)) {
          await sendTgMessage(chatId, `⚠️ እባክዎ የሚያወጡትን የብር መጠን በቁጥር ብቻ ይጻፉ (ከ *100* እስከ *${maxWithdrawable}* ብር)፦`);
          return res.sendStatus(200);
        }
        amt = Number(cleaned);
      }

      if (!Number.isFinite(amt) || amt < 100) {
        await sendTgMessage(chatId, '⚠️ ዝቅተኛው ማውጣት የሚቻለው መጠን *100 ብር* ነው! እባክዎ ከ100 ብር ጀምሮ ያስገቡ፦');
        return res.sendStatus(200);
      }
      if (amt > maxWithdrawable) {
        const msg = reserve > 0
          ? `🚫 *አይፈቀድም!* ለመጀመሪያ ጊዜ 50 ብር በዋሌትዎ ውስጥ ተቀማጭ ሆኖ መቅረት ስላለበት ማውጣት የሚችሉት ከፍተኛው መጠን *${maxWithdrawable} ብር* ብቻ ነው (ጠቅላላ ሒሳብዎ: *${w.balance} ብር*)።`
          : `🚫 *አይፈቀድም!* ዋሌትዎ ላይ ካለው ገንዘብ በላይ ማውጣት አይችሉም (ቀሪ ሒሳብ: *${w.balance} ብር*)።`;
        await sendTgMessage(chatId, msg);
        return res.sendStatus(200);
      }


    pendingWithdrawAmount.set(uidStr, amt);
    userStates.set(uidStr, 'WAITING_WITHDRAW_PHONE');
    await sendTgMessage(
      chatId,
      `📱 *${amt} ብር* የሚላክበትን **የቴሌብር ስልክ ቁጥርዎን** ይጻፉ (ለምሳሌ፦ \`0911223344\`)፦`,
      cancelKeyboard
    );
  } else if (state === 'WAITING_WITHDRAW_PHONE') {
    const phone = text.replace(/\s+/g, '');
    if (!/^(09|07)\d{8}$/.test(phone)) {
      await sendTgMessage(chatId, '⚠️ እባክዎ ትክክለኛ ባለ 10 አሃዝ የኢትዮጵያ ስልክ ቁጥር ይጻፉ (በ `09` ወይም `07` የሚጀምር)።');
      return res.sendStatus(200);
    }
      const amt = Number(pendingWithdrawAmount.get(uidStr) || 0);
      if (amt < 50 || amt > w.balance) {
        userStates.delete(uidStr);
        pendingWithdrawAmount.delete(uidStr);
        await sendTgMessage(chatId, '⚠️ የዋሌት ሒሳብዎ ስለተቀየረ እባክዎ እንደገና ይሞክሩ።', mainKeyboard);
        return res.sendStatus(200);
      }

      pendingWithdrawAmount.set(uidStr, amt + '|' + phone);
      userStates.set(uidStr, 'WAITING_WITHDRAW_NAME');
      await sendTgMessage(
        chatId,
        `👤 *${amt} ብር* የሚላክለትን **የቴሌብር አካውንት ሙሉ ስም** ይጻፉ፦`,
        cancelKeyboard
      );
    } else if (state === 'WAITING_WITHDRAW_NAME') {
      const accountName = text.trim();
      if (accountName.length < 3) {
        await sendTgMessage(chatId, '⚠️ እባክዎ ትክክለኛ የቴሌብር አካውንት ሙሉ ስም ይጻፉ፦');
        return res.sendStatus(200);
      }

      const savedData = String(pendingWithdrawAmount.get(uidStr) || '').split('|');
      const amt = Number(savedData.at(0) || 0);
      const phone = savedData.at(1) || '';

      if (amt < 50 || amt > w.balance || !phone) {
        userStates.delete(uidStr);
        pendingWithdrawAmount.delete(uidStr);
        await sendTgMessage(chatId, '⚠️ የዋሌት ሒሳብዎ ስለተቀየረ እባክዎ እንደገና ይሞክሩ።', mainKeyboard);
        return res.sendStatus(200);
      }

      w.balance -= amt;
      await w.save();
      pendingWithdrawAmount.delete(uidStr);
      userStates.delete(uidStr);
      pendingWithdrawals.add(uidStr);

      const wdButtons = {
        inline_keyboard: [[
          { text: `✅ ተከፍሏል (${amt} ብር)`, callback_data: `app_wd_${chatId}_${amt}` },
          { text: '❌ ሰርዝ (ብሩን መልስ)', callback_data: `rej_wd_${chatId}_${amt}` }
        ]]
      };
      await sendTgMessage(
        ADMIN_ID,
        `💸 *የገንዘብ ማውጣት ጥያቄ (Withdrawal)!*\n\n` +
        `👤 ተጫዋች: ${userName} (ID: \`${chatId}\`)\n` +
        `💵 የሚላክ መጠን: *${amt} ብር*\n` +
        `📱 የቴሌብር ስልክ: \`${phone}\`\n` +
        `🏷️ የቴሌብር ስም: *${accountName}*\n` +
        `💰 የቀረው ዋሌት ሒሳብ: *${w.balance} ብር*`,
        wdButtons
      );

      await sendTgMessage(
        chatId,
        `✅ *${amt} ብር* ወደ ቴሌብር ቁጥር \`${phone}\` (*${accountName}*) እንዲላክ ጥያቄዎ ተልኳል።\n💰 አዲስ የዋሌት ቀሪ ሒሳብዎ: *${w.balance} ብር*`,
        mainKeyboard
      );

    
  }

  res.sendStatus(200);
});

app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));

