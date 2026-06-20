// State management
let state = {
  currentView: 'record',
  city: '서울',
  temperature: 24,
  weatherDesc: '맑음',
  selectedEmoji: null,
  clothes: [],
  records: [], // Past clothing records
  // Recommendation choices
  currentRecommendation: {
    top: null,
    bottom: null,
    outer: null
  },
  // Add form selection state
  addForm: {
    imageBase64: null,
    category: null,
    thickness: null
  },
  // Closet filter
  closetFilter: 'all'
};

// Weather emoticon mappings for recommendation mapping and UI
const EMOJI_MAPPING = {
  sunny: { label: '맑음', icon: '☀️' },
  cloudy: { label: '흐림', icon: '☁️' },
  shower: { label: '구름조금/소나기', icon: '🌦' },
  rainy: { label: '비', icon: '🌧' },
  snowy: { label: '눈', icon: '❄️' },
  stormy: { label: '천둥번개', icon: '⚡' },
  foggy: { label: '안개/바람', icon: '🌫' }
};

// DOM elements
const DOM = {
  weatherText: document.getElementById('weather-text'),
  weatherPill: document.getElementById('weather-pill'),
  weatherSearchContainer: document.getElementById('weather-search-container'),
  citySearchInput: document.getElementById('city-search-input'),
  citySearchBtn: document.getElementById('city-search-btn'),
  
  // Navigation
  navRecord: document.getElementById('nav-btn-record'),
  navRecommend: document.getElementById('nav-btn-recommend'),
  navCloset: document.getElementById('nav-btn-closet'),
  
  // Views
  viewRecord: document.getElementById('view-record'),
  viewRecommend: document.getElementById('view-recommend'),
  viewCloset: document.getElementById('view-closet'),
  
  // Record view elements
  emojiGrid: document.getElementById('weather-emoji-grid'),
  moodTextarea: document.getElementById('mood-textarea'),
  moodCharCounter: document.getElementById('mood-char-counter'),
  sentenceCounter: document.getElementById('sentence-counter'),
  btnGetRecommendation: document.getElementById('btn-get-recommendation'),
  historyListContainer: document.getElementById('history-list-container'),
  
  // Recommendation view elements
  recommendationContainer: document.getElementById('recommendation-result-container'),
  btnShuffleRecommendation: document.getElementById('btn-shuffle-recommendation'),
  btnSaveRecord: document.getElementById('btn-save-record'),
  
  // Closet view elements
  btnToggleAddForm: document.getElementById('btn-toggle-add-form'),
  addFormCard: document.getElementById('add-clothes-form-card'),
  imageUploadZone: document.getElementById('image-upload-zone'),
  imageUploadPreview: document.getElementById('image-upload-preview'),
  uploadZoneText: document.getElementById('upload-zone-text'),
  btnRemoveUpload: document.getElementById('btn-remove-upload'),
  imageFileInput: document.getElementById('image-file-input'),
  
  clothesNameInput: document.getElementById('clothes-name-input'),
  clothesNameCounter: document.getElementById('clothes-name-counter'),
  categorySelector: document.getElementById('category-selector'),
  thicknessSelector: document.getElementById('thickness-selector'),
  btnSaveClothes: document.getElementById('btn-save-clothes'),
  
  closetFilterTabs: document.getElementById('closet-filter-tabs-container'),
  closetGrid: document.getElementById('closet-items-grid'),
  
  // Toast
  toast: document.getElementById('custom-toast'),
  toastMessage: document.getElementById('toast-message')
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
  initDateAndWeather();
  initLocalStorage();
  initHistoryRecords();
  setupEventListeners();
  renderCloset();
});

// 1. Date & Weather Fetching
function initDateAndWeather() {
  updateDateTimeDisplay();
  // Attempt to fetch weather
  fetchWeatherFromAPI();
}

function updateDateTimeDisplay() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const date = String(now.getDate()).padStart(2, '0');
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  const dayName = days[now.getDay()];
  
  const dateString = `${year}년 ${month}월 ${date}일 (${dayName}요일)`;
  DOM.weatherText.innerHTML = `${dateString} <span style="font-weight:700; color:#818cf8; margin-left:4px;">${state.city}, ${state.temperature}°C</span>`;
}

// Fetch real-time weather from public API (wttr.in or backup)
async function fetchWeatherFromAPI(cityName = '') {
  try {
    DOM.weatherText.innerHTML = `날씨 정보 동기화 중...`;
    
    // wttr.in endpoint. IfcityName is empty, it uses IP location.
    const queryCity = cityName ? encodeURIComponent(cityName) : '';
    const response = await fetch(`https://wttr.in/${queryCity}?format=j1`, {
      headers: {
        'Accept-Language': 'ko'
      }
    });
    
    if (!response.ok) throw new Error('Weather API request failed');
    
    const data = await response.json();
    const nearestArea = data.nearest_area && data.nearest_area[0];
    const currentCondition = data.current_condition && data.current_condition[0];
    
    if (currentCondition) {
      state.temperature = parseInt(currentCondition.temp_C, 10) || 24;
      
      // Determine korean city name
      if (cityName) {
        state.city = cityName;
      } else if (nearestArea && nearestArea.areaName && nearestArea.areaName[0]) {
        // Simple translation maps for major Korean cities returned by wttr.in
        const rawCity = nearestArea.areaName[0].value;
        state.city = translateCityName(rawCity);
      } else {
        state.city = '서울';
      }
      
      // Map weather code/desc to app themes if possible
      const desc = currentCondition.lang_ko ? currentCondition.lang_ko[0].value : currentCondition.weatherDesc[0].value;
      state.weatherDesc = desc;
      
      // Apply theme based on description/weather code
      applyWeatherTheme(desc);
      updateDateTimeDisplay();
    }
  } catch (error) {
    console.error('Weather load error:', error);
    // Geolocation fallback
    fallbackToGeolocation();
  }
}

function fallbackToGeolocation() {
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const lat = position.coords.latitude;
          const lon = position.coords.longitude;
          const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m`);
          const data = await res.json();
          if (data.current) {
            state.temperature = Math.round(data.current.temperature_2m);
            state.city = '내 주변';
            updateDateTimeDisplay();
          }
        } catch (e) {
          useDefaultWeather();
        }
      },
      () => {
        useDefaultWeather();
      }
    );
  } else {
    useDefaultWeather();
  }
}

function useDefaultWeather() {
  state.city = '서울';
  state.temperature = 24; // Default standard temperature
  updateDateTimeDisplay();
  applyWeatherTheme('맑음');
}

function translateCityName(city) {
  const map = {
    'Seoul': '서울', 'Incheon': '인천', 'Busan': '부산', 'Daegu': '대구', 
    'Daejeon': '대전', 'Gwangju': '광주', 'Suwon': '수원', 'Ulsan': '울산', 
    'Jeju': '제주', 'Seongnam': '성남', 'Goyang': '고양', 'Yongin': '용인', 
    'Bucheon': '부천', 'Ansan': '안산', 'Cheongju': '청주', 'Jeonju': '전주'
  };
  return map[city] || city;
}

function applyWeatherTheme(desc) {
  document.body.className = ''; // Reset
  const text = desc.toLowerCase();
  
  if (text.includes('비') || text.includes('소나기') || text.includes('rain') || text.includes('shower')) {
    document.body.classList.add('theme-rainy');
  } else if (text.includes('눈') || text.includes('snow')) {
    document.body.classList.add('theme-snowy');
  } else if (text.includes('흐림') || text.includes('구름') || text.includes('cloud') || text.includes('overcast')) {
    document.body.classList.add('theme-cloudy');
  } else if (text.includes('맑음') || text.includes('sun') || text.includes('clear')) {
    document.body.classList.add('theme-sunny');
  } else {
    // Default gradient base
  }
}

// 2. Data Persistence (Local Storage)
function initLocalStorage() {
  const savedClothes = localStorage.getItem('weather_closet_items');
  if (savedClothes) {
    state.clothes = JSON.parse(savedClothes);
    // Migration: Update old presets containing SVGs to the new Unsplash URLs
    let updated = false;
    state.clothes = state.clothes.map(item => {
      const match = PRESET_CLOTHES.find(p => p.id === item.id);
      if (match && (item.image.startsWith('data:image/svg') || item.image.includes('preset-outer-1'))) {
        updated = true;
        return { ...item, image: match.image };
      }
      return item;
    });
    if (updated) {
      saveClothesToLocalStorage();
    }
  } else {
    // Seed with preset clothes
    state.clothes = [...PRESET_CLOTHES];
    localStorage.setItem('weather_closet_items', JSON.stringify(state.clothes));
  }
}

function saveClothesToLocalStorage() {
  localStorage.setItem('weather_closet_items', JSON.stringify(state.clothes));
}

// 3. View Switcher
function switchView(viewName) {
  state.currentView = viewName;
  
  // Update Nav Active states
  DOM.navRecord.classList.remove('active');
  DOM.navRecommend.classList.remove('active');
  DOM.navCloset.classList.remove('active');
  
  // Update View Active states
  DOM.viewRecord.classList.remove('active');
  DOM.viewRecommend.classList.remove('active');
  DOM.viewCloset.classList.remove('active');
  
  if (viewName === 'record') {
    DOM.navRecord.classList.add('active');
    DOM.viewRecord.classList.add('active');
  } else if (viewName === 'recommend') {
    DOM.navRecommend.classList.add('active');
    DOM.viewRecommend.classList.add('active');
  } else if (viewName === 'closet') {
    DOM.navCloset.classList.add('active');
    DOM.viewCloset.classList.add('active');
  }
}

window.switchView = switchView; // Expose to global scope for HTML onclicks

// 4. Alert & Toast System
function showToast(message, type = 'warning') {
  DOM.toastMessage.textContent = message;
  DOM.toast.className = 'custom-alert'; // reset
  
  if (type === 'success') {
    DOM.toast.style.background = 'rgba(16, 185, 129, 0.95)';
    DOM.toast.style.boxShadow = '0 10px 25px rgba(16, 185, 129, 0.3)';
    DOM.toast.querySelector('i').className = 'fa-solid fa-circle-check';
  } else {
    DOM.toast.style.background = 'rgba(239, 68, 68, 0.95)';
    DOM.toast.style.boxShadow = '0 10px 25px rgba(239, 68, 68, 0.3)';
    DOM.toast.querySelector('i').className = 'fa-solid fa-triangle-exclamation';
  }
  
  DOM.toast.classList.add('active');
  
  // Auto hide after 3 seconds
  setTimeout(() => {
    DOM.toast.classList.remove('active');
  }, 3000);
}

// 5. Text & Sentence Utilities
function countSentences(text) {
  if (!text.trim()) return 0;
  // Splits by sentence endings (. ! ? or newline)
  const sentences = text.split(/[.!?\n]/).map(s => s.trim()).filter(s => s.length > 0);
  return sentences.length;
}

// 6. Setup Event Listeners
function setupEventListeners() {
  
  // Custom Weather Search toggle
  DOM.weatherPill.addEventListener('click', () => {
    const isHidden = DOM.weatherSearchContainer.style.display === 'none';
    DOM.weatherSearchContainer.style.display = isHidden ? 'flex' : 'none';
    if (isHidden) DOM.citySearchInput.focus();
  });
  
  DOM.citySearchBtn.addEventListener('click', () => {
    const cityVal = DOM.citySearchInput.value.trim();
    if (cityVal) {
      fetchWeatherFromAPI(cityVal);
      DOM.weatherSearchContainer.style.display = 'none';
      DOM.citySearchInput.value = '';
    }
  });
  
  DOM.citySearchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      DOM.citySearchBtn.click();
    }
  });

  // Weather Emoji Grid selection
  DOM.emojiGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('.emoji-btn');
    if (!btn) return;
    
    // Clear previous selection
    DOM.emojiGrid.querySelectorAll('.emoji-btn').forEach(b => b.classList.remove('selected'));
    
    // Select new
    btn.classList.add('selected');
    state.selectedEmoji = btn.dataset.emoji;
  });
  
  // Mood text area character counting and sentence limit check
  DOM.moodTextarea.addEventListener('input', () => {
    const text = DOM.moodTextarea.value;
    
    // Char counting
    DOM.moodCharCounter.textContent = `${text.length}자`;
    if (text.length >= 180) {
      DOM.moodCharCounter.classList.add('limit-near');
    } else {
      DOM.moodCharCounter.classList.remove('limit-near');
    }
    
    // Sentence counting
    const sentenceCount = countSentences(text);
    DOM.sentenceCounter.textContent = `${sentenceCount} / 3 문장`;
    if (sentenceCount > 3) {
      DOM.sentenceCounter.style.color = 'var(--accent-red)';
    } else {
      DOM.sentenceCounter.style.color = 'var(--text-secondary)';
    }
  });
  
  // Get Recommendation Button Click
  DOM.btnGetRecommendation.addEventListener('click', () => {
    // 1. Check if weather emoticon is selected
    if (!state.selectedEmoji) {
      showToast('먼저 오늘 느낀 날씨 분위기를 선택해주세요');
      // Remain on record screen, scroll to emoji selection
      DOM.emojiGrid.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    
    // 2. Validate Mood Text Sentence Count
    const text = DOM.moodTextarea.value;
    const sentenceCount = countSentences(text);
    if (sentenceCount > 3) {
      showToast('오늘의 기분 기록은 세 문장 이내로 작성해주세요.');
      DOM.moodTextarea.focus();
      return;
    }
    
    // 3. Generate Recommendation
    const success = generateRecommendation();
    if (success) {
      switchView('recommend');
    }
  });
  
  // Shuffle recommendation button
  DOM.btnShuffleRecommendation.addEventListener('click', () => {
    generateRecommendation(true); // shuffle mode
  });
  
  // Save record button (Confirm Outfit)
  DOM.btnSaveRecord.addEventListener('click', () => {
    const rec = state.currentRecommendation;
    if (!rec.top && !rec.bottom) {
      showToast('추천된 코디가 올바르지 않습니다.');
      return;
    }

    const now = new Date();
    const dateStr = `${now.getFullYear()}년 ${String(now.getMonth() + 1).padStart(2, '0')}월 ${String(now.getDate()).padStart(2, '0')}일`;

    // Deep copy recommended clothes details to preserve them in history even if original clothes get deleted
    const topCopy = rec.top ? { ...rec.top } : null;
    const bottomCopy = rec.bottom ? { ...rec.bottom } : null;
    const outerCopy = rec.outer ? { ...rec.outer } : null;

    const newRecord = {
      id: 'record-' + Date.now(),
      date: dateStr,
      city: state.city,
      temperature: state.temperature,
      emoji: state.selectedEmoji,
      mood: DOM.moodTextarea.value.trim(),
      outfit: {
        top: topCopy,
        bottom: bottomCopy,
        outer: outerCopy
      }
    };

    state.records.unshift(newRecord);
    localStorage.setItem('weather_closet_records', JSON.stringify(state.records));

    showToast('오늘의 코디와 날씨 기록이 저장되었습니다!', 'success');

    // Reset record view inputs
    DOM.moodTextarea.value = '';
    DOM.moodCharCounter.textContent = '0자';
    DOM.sentenceCounter.textContent = '0 / 3 문장';
    DOM.sentenceCounter.style.color = 'var(--text-secondary)';
    DOM.emojiGrid.querySelectorAll('.emoji-btn').forEach(b => b.classList.remove('selected'));
    state.selectedEmoji = null;

    renderHistory();

    setTimeout(() => {
      switchView('record');
    }, 1200);
  });
  
  // Closet toggle add form
  DOM.btnToggleAddForm.addEventListener('click', () => {
    const isHidden = DOM.addFormCard.style.display === 'none';
    DOM.addFormCard.style.display = isHidden ? 'flex' : 'none';
    DOM.btnToggleAddForm.innerHTML = isHidden ? 
      '<i class="fa-solid fa-minus"></i> 닫기' : 
      '<i class="fa-solid fa-plus"></i> 새 옷 등록';
      
    if (isHidden) {
      DOM.addFormCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
  
  // Image Upload handlers
  DOM.imageUploadZone.addEventListener('click', () => {
    DOM.imageFileInput.click();
  });
  
  DOM.imageFileInput.addEventListener('change', handleFileSelect);
  
  // Drag & drop triggers for file upload
  DOM.imageUploadZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    DOM.imageUploadZone.classList.add('dragover');
  });
  
  DOM.imageUploadZone.addEventListener('dragleave', () => {
    DOM.imageUploadZone.classList.remove('dragover');
  });
  
  DOM.imageUploadZone.addEventListener('drop', (e) => {
    e.preventDefault();
    DOM.imageUploadZone.classList.remove('dragover');
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      DOM.imageFileInput.files = files;
      handleFileSelect({ target: DOM.imageFileInput });
    }
  });
  
  // Remove uploaded image
  DOM.btnRemoveUpload.addEventListener('click', (e) => {
    e.stopPropagation(); // Prevent opening file chooser
    resetImageUpload();
    validateRegisterForm();
  });
  
  // Clothes Name Input field character restriction (20 chars max)
  DOM.clothesNameInput.addEventListener('input', () => {
    let value = DOM.clothesNameInput.value;
    
    // Prevent typing beyond 20 characters
    if (value.length > 20) {
      value = value.slice(0, 20);
      DOM.clothesNameInput.value = value;
    }
    
    DOM.clothesNameCounter.textContent = `${value.length} / 20`;
    validateRegisterForm();
  });
  
  // Category attribute selection
  DOM.categorySelector.addEventListener('click', (e) => {
    const btn = e.target.closest('.attr-option');
    if (!btn) return;
    
    DOM.categorySelector.querySelectorAll('.attr-option').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    state.addForm.category = btn.dataset.value;
    
    validateRegisterForm();
  });
  
  // Thickness attribute selection
  DOM.thicknessSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('.attr-option');
    if (!btn) return;
    
    DOM.thicknessSelector.querySelectorAll('.attr-option').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    state.addForm.thickness = btn.dataset.value;
    
    validateRegisterForm();
  });
  
  // Save Clothes Submit
  DOM.btnSaveClothes.addEventListener('click', (e) => {
    // Double check attributes selection
    if (!state.addForm.category || !state.addForm.thickness) {
      showToast('옷의 분류와 두께감을 선택해주세요');
      e.preventDefault();
      return;
    }
    
    const name = DOM.clothesNameInput.value.trim();
    if (!name) {
      showToast('옷의 이름을 입력해주세요');
      return;
    }
    
    // Process image fallback if none loaded
    let imageSrc = state.addForm.imageBase64;
    if (!imageSrc) {
      // Fallback SVG representation based on category selection
      imageSrc = getFallbackSVG(state.addForm.category);
    }
    
    // Save new clothes
    const newCloth = {
      id: 'user-cloth-' + Date.now(),
      name: name,
      category: state.addForm.category,
      thickness: state.addForm.thickness,
      image: imageSrc,
      isPreset: false
    };
    
    state.clothes.unshift(newCloth); // Add to front
    saveClothesToLocalStorage();
    
    // Success flow
    showToast('새 옷이 내 옷장에 저장되었습니다!', 'success');
    resetClothesForm();
    renderCloset();
  });
  
  // Closet Filter pills
  DOM.closetFilterTabs.addEventListener('click', (e) => {
    const pill = e.target.closest('.filter-pill');
    if (!pill) return;
    
    DOM.closetFilterTabs.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    
    state.closetFilter = pill.dataset.filter;
    renderCloset();
  });
}

// 7. File selection and image conversion
function handleFileSelect(e) {
  const file = e.target.files[0];
  if (!file) return;
  
  if (!file.type.startsWith('image/')) {
    showToast('이미지 파일만 업로드할 수 있습니다.');
    return;
  }
  
  const reader = new FileReader();
  reader.onload = (event) => {
    state.addForm.imageBase64 = event.target.result;
    
    // Update preview UI
    DOM.imageUploadPreview.src = event.target.result;
    DOM.imageUploadPreview.style.display = 'block';
    DOM.btnRemoveUpload.style.display = 'flex';
    DOM.uploadZoneText.style.display = 'none';
    
    validateRegisterForm();
  };
  reader.readAsDataURL(file);
}

function resetImageUpload() {
  state.addForm.imageBase64 = null;
  DOM.imageFileInput.value = '';
  DOM.imageUploadPreview.src = '';
  DOM.imageUploadPreview.style.display = 'none';
  DOM.btnRemoveUpload.style.display = 'none';
  DOM.uploadZoneText.style.display = 'block';
}

function resetClothesForm() {
  DOM.clothesNameInput.value = '';
  DOM.clothesNameCounter.textContent = '0 / 20';
  
  DOM.categorySelector.querySelectorAll('.attr-option').forEach(b => b.classList.remove('selected'));
  DOM.thicknessSelector.querySelectorAll('.attr-option').forEach(b => b.classList.remove('selected'));
  
  state.addForm.category = null;
  state.addForm.thickness = null;
  resetImageUpload();
  
  DOM.btnSaveClothes.disabled = true;
  
  // Collapse form
  DOM.addFormCard.style.display = 'none';
  DOM.btnToggleAddForm.innerHTML = '<i class="fa-solid fa-plus"></i> 새 옷 등록';
}

// Form active state checker
function validateRegisterForm() {
  const nameEntered = DOM.clothesNameInput.value.trim().length > 0;
  const categorySelected = state.addForm.category !== null;
  const thicknessSelected = state.addForm.thickness !== null;
  
  // Save button activates when BOTH category and thickness are selected
  const isValid = categorySelected && thicknessSelected;
  
  DOM.btnSaveClothes.disabled = !isValid;
}

// SVG Fallback creator for clothes registration when no image uploaded
function getFallbackSVG(category) {
  if (category === 'top') {
    return `data:image/svg+xml;utf8,<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><path d="M20,30 L35,20 L40,25 C45,20 55,20 60,25 L65,20 L80,30 L73,45 L67,43 L67,85 L33,85 L33,43 L27,45 Z" fill="%23f0f4f8" stroke="%233b82f6" stroke-width="3" stroke-linejoin="round"/><path d="M40,25 C45,28 55,28 60,25" fill="none" stroke="%233b82f6" stroke-width="3"/></svg>`;
  } else if (category === 'bottom') {
    return `data:image/svg+xml;utf8,<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><path d="M25,20 L75,20 L77,88 L53,88 L52,55 L48,55 L47,88 L23,88 Z" fill="%2360a5fa" stroke="%231d4ed8" stroke-width="3" stroke-linejoin="round"/><path d="M25,30 L75,30" fill="none" stroke="%231d4ed8" stroke-width="2"/></svg>`;
  } else {
    // outer
    return `data:image/svg+xml;utf8,<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><path d="M20,30 L30,20 L40,25 C45,20 55,20 60,25 L70,20 L80,30 L68,65 L63,63 L63,85 L37,85 L37,63 L32,65 Z" fill="%23fef3c7" stroke="%23d97706" stroke-width="3" stroke-linejoin="round"/><path d="M40,25 L50,45 L60,25" fill="none" stroke="%23d97706" stroke-width="3"/><path d="M50,45 L50,85" fill="none" stroke="%23d97706" stroke-width="3"/></svg>`;
  }
}

// 8. Recommendation Algorithm Engine
function generateRecommendation(isShuffle = false) {
  // Check empty closet constraint
  const topsInCloset = state.clothes.filter(c => c.category === 'top');
  const bottomsInCloset = state.clothes.filter(c => c.category === 'bottom');
  
  if (topsInCloset.length === 0 || bottomsInCloset.length === 0) {
    showToast('내 옷장에 옷을 먼저 등록해주세요(최소 상의/하의 1개 이상)');
    setTimeout(() => {
      switchView('closet');
      // Open add form automatically to guide user
      if (DOM.addFormCard.style.display === 'none') {
        DOM.btnToggleAddForm.click();
      }
    }, 1500);
    return false;
  }
  
  // Decide target thickness based on real-time temperature
  let targetThickness = 'normal'; // default
  if (state.temperature >= 23) {
    targetThickness = 'thin';
  } else if (state.temperature < 12) {
    targetThickness = 'thick';
  }
  
  // 1. FILTER TOPS
  let matchingTops = state.clothes.filter(c => c.category === 'top' && c.thickness === targetThickness);
  if (matchingTops.length === 0) {
    // Graceful fallback to any tops in closet
    matchingTops = topsInCloset;
  }
  
  // 2. FILTER BOTTOMS
  let matchingBottoms = state.clothes.filter(c => c.category === 'bottom' && c.thickness === targetThickness);
  if (matchingBottoms.length === 0) {
    // Graceful fallback
    matchingBottoms = bottomsInCloset;
  }
  
  // 3. FILTER OUTERS/OTHERS
  let matchingOuters = [];
  const emoji = state.selectedEmoji;
  const isRainyEmoji = (emoji === 'rainy' || emoji === 'shower' || emoji === 'stormy');
  const isChillyEmoji = (emoji === 'snowy' || emoji === 'foggy' || state.temperature < 16);
  
  const allOuters = state.clothes.filter(c => c.category === 'outer');
  
  if (allOuters.length > 0) {
    if (isRainyEmoji) {
      // Find rain gear (umbrella or waterproof outerwear)
      matchingOuters = allOuters.filter(c => 
        c.name.includes('우산') || 
        c.name.includes('방수') || 
        c.name.includes('윈드') || 
        c.name.includes('레인')
      );
      // Fallback if specific rain gear is missing
      if (matchingOuters.length === 0) {
        matchingOuters = allOuters.filter(c => c.thickness === 'thin' || c.thickness === 'normal');
      }
    } else if (isChillyEmoji) {
      // Find warmer outerwear cardigans, puffer, etc
      matchingOuters = allOuters.filter(c => c.thickness === 'thick' || c.thickness === 'normal');
    } else {
      // Light outerwear or sun protections
      matchingOuters = allOuters.filter(c => c.thickness === 'thin');
    }
    
    // Fallback if filter is empty
    if (matchingOuters.length === 0) {
      matchingOuters = allOuters;
    }
  }
  
  // Random Selection (Random Matching)
  let chosenTop = matchingTops[Math.floor(Math.random() * matchingTops.length)];
  let chosenBottom = matchingBottoms[Math.floor(Math.random() * matchingBottoms.length)];
  let chosenOuter = matchingOuters.length > 0 ? matchingOuters[Math.floor(Math.random() * matchingOuters.length)] : null;
  
  // If shuffle and we have multiple options, try to get a different one
  if (isShuffle) {
    if (matchingTops.length > 1) {
      while (chosenTop.id === state.currentRecommendation.top?.id) {
        chosenTop = matchingTops[Math.floor(Math.random() * matchingTops.length)];
      }
    }
    if (matchingBottoms.length > 1) {
      while (chosenBottom.id === state.currentRecommendation.bottom?.id) {
        chosenBottom = matchingBottoms[Math.floor(Math.random() * matchingBottoms.length)];
      }
    }
    if (chosenOuter && matchingOuters.length > 1) {
      while (chosenOuter.id === state.currentRecommendation.outer?.id) {
        chosenOuter = matchingOuters[Math.floor(Math.random() * matchingOuters.length)];
      }
    }
  }
  
  // Save recommendations to state
  state.currentRecommendation.top = chosenTop;
  state.currentRecommendation.bottom = chosenBottom;
  state.currentRecommendation.outer = chosenOuter;
  
  renderRecommendationDisplay();
  return true;
}

function renderRecommendationDisplay() {
  const container = DOM.recommendationContainer;
  container.innerHTML = '';
  
  const rec = state.currentRecommendation;
  const tempWord = state.temperature >= 23 ? '얇음/여름' : (state.temperature < 12 ? '두꺼움/겨울' : '보통/봄·가을');
  
  // 1. Render Top Card
  if (rec.top) {
    container.appendChild(createRecommendationCardHTML('상의', rec.top, `오늘 기온(${state.temperature}°C)에 맞는 [${tempWord}] 두께의 상의`));
  }
  
  // 2. Render Bottom Card
  if (rec.bottom) {
    container.appendChild(createRecommendationCardHTML('하의', rec.bottom, `상의와 어울리는 편안한 매칭 하의`));
  }
  
  // 3. Render Outer Card
  if (rec.outer) {
    let outerReason = '날씨에 어울리는 추천 외출 아이템';
    const emoji = state.selectedEmoji;
    if (emoji === 'rainy' || emoji === 'shower' || emoji === 'stormy') {
      outerReason = '비가 오는 날씨를 대비해 방수 아우터 또는 우산을 추천합니다!';
    } else if (state.temperature < 16 || emoji === 'snowy' || emoji === 'foggy') {
      outerReason = '쌀쌀한 기운이 있어 몸을 보호할 가디건/패딩 외투를 추천합니다.';
    }
    container.appendChild(createRecommendationCardHTML('아우터/기타', rec.outer, outerReason));
  } else {
    // Outer not recommended or missing
    const noOuterCard = document.createElement('div');
    noOuterCard.className = 'recommend-item-card';
    noOuterCard.innerHTML = `
      <div class="recommend-item-img-container">
        <i class="fa-solid fa-sun" style="font-size:32px; color:var(--text-muted);"></i>
      </div>
      <div class="recommend-item-info">
        <span class="recommend-item-badge badge-outer">아우터 없음</span>
        <div class="recommend-item-name">외투 필요 없음</div>
        <div class="recommend-item-desc">오늘 기온(${state.temperature}°C)에는 가벼운 차림이 좋습니다.</div>
      </div>
    `;
    container.appendChild(noOuterCard);
  }
}

function createRecommendationCardHTML(role, item, reasonText) {
  const card = document.createElement('div');
  card.className = 'recommend-item-card slide-up';
  
  const badgeClass = role === '상의' ? 'badge-top' : (role === '하의' ? 'badge-bottom' : 'badge-outer');
  const typeText = item.thickness === 'thin' ? '얇음/여름' : (item.thickness === 'thick' ? '두꺼움/겨울' : '보통/봄·가을');
  
  card.innerHTML = `
    <div class="recommend-item-img-container">
      ${item.image.startsWith('data:image/svg') ? item.image : `<img src="${item.image}" alt="${item.name}">`}
    </div>
    <div class="recommend-item-info">
      <span class="recommend-item-badge ${badgeClass}">${role} | ${typeText}</span>
      <div class="recommend-item-name">${item.name}</div>
      <div class="recommend-item-desc">${reasonText}</div>
    </div>
  `;
  return card;
}

// 9. Closet Grid Rendering & Filters
function renderCloset() {
  const grid = DOM.closetGrid;
  grid.innerHTML = '';
  
  let filteredItems = state.clothes;
  if (state.closetFilter !== 'all') {
    filteredItems = state.clothes.filter(c => c.category === state.closetFilter);
  }
  
  if (filteredItems.length === 0) {
    grid.innerHTML = `
      <div class="empty-placeholder" style="grid-column: span 2;">
        <i class="fa-solid fa-shirt"></i>
        <p>해당 카테고리에 옷이 없습니다.<br>새로운 옷을 등록해보세요!</p>
      </div>
    `;
    return;
  }
  
  filteredItems.forEach(item => {
    const card = document.createElement('div');
    card.className = 'closet-item-card slide-up';
    card.id = `closet-item-${item.id}`;
    
    const seasonText = item.thickness === 'thin' ? '얇음' : (item.thickness === 'thick' ? '두꺼움' : '보통');
    const isPreset = item.id.toString().startsWith('preset');
    
    card.innerHTML = `
      ${isPreset ? '<span class="preset-badge">기본</span>' : ''}
      <div class="closet-item-img-box">
        ${item.image.startsWith('data:image/svg') ? item.image : `<img src="${item.image}" alt="${item.name}">`}
      </div>
      <div class="closet-item-info">
        <div class="closet-item-name" title="${item.name}">${item.name}</div>
        <div class="closet-item-meta">
          <span class="closet-item-season"><i class="fa-regular fa-snowflake"></i> ${seasonText}</span>
          <button class="delete-item-btn" onclick="deleteClosetItem('${item.id}')" title="삭제">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>
      </div>
    `;
    grid.appendChild(card);
  });
}

function deleteClosetItem(id) {
  if (confirm('이 옷을 옷장에서 삭제하시겠습니까?')) {
    state.clothes = state.clothes.filter(c => c.id !== id);
    saveClothesToLocalStorage();
    renderCloset();
    showToast('옷장에서 삭제되었습니다.', 'success');
  }
}

// Bind to window to allow deletion from inline button click
window.deleteClosetItem = deleteClosetItem;
window.switchView = switchView;

// 10. Coordination History Functions
function initHistoryRecords() {
  const savedRecords = localStorage.getItem('weather_closet_records');
  if (savedRecords) {
    state.records = JSON.parse(savedRecords);
  } else {
    state.records = [];
  }
  renderHistory();
}

function renderHistory() {
  const container = DOM.historyListContainer;
  if (!container) return;
  
  container.innerHTML = '';
  
  if (state.records.length === 0) {
    container.innerHTML = `
      <div class="empty-placeholder" style="padding: 20px 10px;">
        <i class="fa-solid fa-calendar-xmark" style="font-size: 32px;"></i>
        <p style="font-size: 13px;">아직 저장된 코디 기록이 없습니다.<br>오늘의 착장을 확정해 보세요!</p>
      </div>
    `;
    return;
  }
  
  state.records.forEach(rec => {
    const card = document.createElement('div');
    card.className = 'history-card slide-up';
    card.id = `history-card-${rec.id}`;
    
    const emojiInfo = EMOJI_MAPPING[rec.emoji];
    const emojiIcon = emojiInfo ? emojiInfo.icon : '☀️';
    
    // Build outfit miniature preview
    let outfitHTML = '';
    if (rec.outfit.top) {
      outfitHTML += createHistoryClothMiniHTML('top', '상의', rec.outfit.top);
    }
    if (rec.outfit.bottom) {
      outfitHTML += createHistoryClothMiniHTML('bottom', '하의', rec.outfit.bottom);
    }
    if (rec.outfit.outer) {
      outfitHTML += createHistoryClothMiniHTML('outer', '아우터/기타', rec.outfit.outer);
    }
    
    card.innerHTML = `
      <div class="history-card-header">
        <div class="history-date-box">
          <i class="fa-regular fa-calendar-days" style="color:var(--primary); font-size:14px;"></i>
          <span>${rec.date}</span>
          <span class="history-weather-badge">${emojiIcon} ${rec.city}, ${rec.temperature}°C</span>
        </div>
        <button class="delete-item-btn" onclick="deleteHistoryRecord('${rec.id}')" title="기록 삭제" style="padding: 4px 6px; background: none; border: none; height: auto; width: auto; color: var(--text-muted);">
          <i class="fa-solid fa-trash-can" style="font-size: 12px;"></i>
        </button>
      </div>
      ${rec.mood ? `<div class="history-card-mood">"${rec.mood}"</div>` : ''}
      <div class="history-card-clothes">
        ${outfitHTML}
      </div>
    `;
    
    container.appendChild(card);
  });
}

function createHistoryClothMiniHTML(role, roleLabel, item) {
  const isSvg = item.image.startsWith('data:image/svg');
  return `
    <div class="history-cloth-mini">
      <div class="history-cloth-img">
        ${isSvg ? item.image : `<img src="${item.image}" alt="${item.name}">`}
      </div>
      <div class="history-cloth-info">
        <span class="history-cloth-role">${roleLabel}</span>
        <span class="history-cloth-name" title="${item.name}">${item.name}</span>
      </div>
    </div>
  `;
}

function deleteHistoryRecord(id) {
  if (confirm('이 날짜의 코디 기록을 삭제하시겠습니까?')) {
    state.records = state.records.filter(r => r.id !== id);
    localStorage.setItem('weather_closet_records', JSON.stringify(state.records));
    renderHistory();
    showToast('코디 기록이 삭제되었습니다.', 'success');
  }
}

// Bind to window to allow deletion from inline button clicks
window.deleteHistoryRecord = deleteHistoryRecord;
window.initHistoryRecords = initHistoryRecords;
window.renderHistory = renderHistory;
