// ================= GIDDYS EDUCATIONAL HUB - CORE ENGINE =================
// Unified module containing Auth, CBT Exam Engine, Gamification, and UI Logic

(function() {
    'use strict';

    // CONFIGURATION
    const firebaseConfig = {
        apiKey: "AIzaSyDx9G8JmuSO4oYOjMzTqtm_eBr4SMa_xqM",
        authDomain: "giddys--educational-hub.firebaseapp.com",
        projectId: "giddys--educational-hub",
        storageBucket: "giddys--educational-hub.firebasestorage.app",
        messagingSenderId: "310247170539",
        appId: "1:310247170539:web:f69c95bed29286c3df39ae"
    };

    // Initialize Firebase
    firebase.initializeApp(firebaseConfig);
    const auth = firebase.auth();
    const db = firebase.firestore();

    // Application state (scoped privately to mitigate DevTools cheating)
    const state = {
        quizSequence: [],
        currentIndex: 0,
        score: 0,
        timer: null,
        timeRemaining: 600,
        customDuration: 600, // default 10 mins (600s)
        customQuestionCount: 10, // default 10 questions
        selectedAnswers: {}, // key: index, value: selection
        flaggedQuestions: new Set(), // set of flagged question indices
        currentSubject: "",
        username: "",
        xp: 0,
        streak: 1,
        coins: 10,
        unlockedBadges: [],
        onlineStatus: navigator.onLine
    };

    // Offline Fallback Question Database
    const offlineDatabase = {
        physics: [
            {
                q: "A student measures a force of 15 N accelerating a textbook of mass 3 kg. What is the acceleration of the textbook?",
                options: ["5 m/s²", "45 m/s²", "0.2 m/s²", "12 m/s²"],
                answer: "5 m/s²",
                explanation: "Using Newton's Second Law: a = F/m = 15/3 = 5 m/s²."
            },
            {
                q: "Which thermodynamic parameter remains constant during an isothermal expansion of an ideal gas?",
                options: ["Temperature", "Pressure", "Volume", "Internal Energy"],
                answer: "Temperature",
                explanation: "An isothermal process is defined as one that occurs at a constant temperature."
            },
            {
                q: "What is the speed of sound in dry air at 0 degrees Celsius?",
                options: ["331 m/s", "343 m/s", "1500 m/s", "300,000 km/s"],
                answer: "331 m/s",
                explanation: "Sound travels at approximately 331 m/s in dry air at 0°C."
            },
            // Additional physics questions
            {
                q: "What is the formula for kinetic energy?",
                options: ["0.5 * m * v^2", "m * v", "m * g * h", "p * v"],
                answer: "0.5 * m * v^2",
                explanation: "Kinetic energy is defined as ½ mv²."
            },
            {
                q: "Which law states that the total current entering a junction equals the total current leaving?",
                options: ["Ohm's Law", "Kirchhoff's Current Law", "Faraday's Law", "Newton's Third Law"],
                answer: "Kirchhoff's Current Law",
                explanation: "KCL describes conservation of charge at a node."
            }
        ],
        chemistry: [
            {
                q: "In a chemistry experiment, a student balances: C3H8 + 5 O2 -> 3 CO2 + 4 H2O. What type of chemical reaction is this?",
                options: ["Combustion", "Decomposition", "Synthesis", "Single Replacement"],
                answer: "Combustion",
                explanation: "Propane reacting with oxygen to yield carbon dioxide and water is a combustion reaction."
            },
            {
                q: "Which element has the atomic number of 6 in the periodic table?",
                options: ["Carbon", "Oxygen", "Nitrogen", "Boron"],
                answer: "Carbon",
                explanation: "Carbon is the sixth element in the periodic table with 6 protons."
            },
            // Additional chemistry questions
            {
                q: "What is the pH of a neutral solution at 25°C?",
                options: ["0", "7", "14", "1"],
                answer: "7",
                explanation: "Neutral water has a pH of 7 at 25°C."
            },
            {
                q: "Which gas is most commonly used as a refrigerant in modern AC systems?",
                options: ["Freon-12", "R-410A", "CO2", "Ammonia"],
                answer: "R-410A",
                explanation: "R-410A is a common replacement for older chlorofluorocarbon refrigerants."
            }
        ],
        mathematics: [
            {
                q: "Evaluate the derivative of f(x) = 3x² + 5x - 9 at x = 2.",
                options: ["17", "11", "6", "12"],
                answer: "17",
                explanation: "f'(x) = 6x + 5. Evaluating at x = 2 gives 6(2) + 5 = 17."
            },
            {
                q: "What is the sum of interior angles of a regular hexagon?",
                options: ["720 degrees", "540 degrees", "360 degrees", "180 degrees"],
                answer: "720 degrees",
                explanation: "Sum of angles = (n - 2) * 180 = (6 - 2) * 180 = 720 degrees."
            },
            // Additional math questions
            {
                q: "What is the integral of 2x dx?",
                options: ["x^2 + C", "2x + C", "x^2/2 + C", "2x^2 + C"],
                answer: "x^2 + C",
                explanation: "∫2x dx = x^2 + C."
            },
            {
                q: "If a triangle has sides 3, 4, 5, what is its area?",
                options: ["6", "7", "12", "24"],
                answer: "6",
                explanation: "It is a right triangle: (3*4)/2 = 6."
            }
        ]
    };

    // ================= TOAST NOTIFICATIONS =================
    const showToast = (message, type = 'info') => {
        const container = document.getElementById('toastContainer');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        
        let icon = 'fa-circle-info';
        if (type === 'success') icon = 'fa-circle-check';
        if (type === 'error') icon = 'fa-triangle-exclamation';
        if (type === 'warning') icon = 'fa-circle-exclamation';

        toast.innerHTML = `
            <i class="fa-solid ${icon}"></i>
            <span>${message}</span>
        `;
        container.appendChild(toast);

        setTimeout(() => toast.classList.add('show'), 10);

        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 3500);
    };

    // ================= UTILITIES & CONTROLS =================
    const cloneAndShuffle = (arr) => {
        const copy = JSON.parse(JSON.stringify(arr));
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    };

    const escapeHtml = (value) => String(value ?? '').replace(/[&<>'"]/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#39;',
        '"': '&quot;'
    })[character]);

    const base64Decode = (str) => {
        try {
            return atob(str);
        } catch(e) {
            return str;
        }
    };

    const getAnswer = (question) => {
        const raw = question.answer;
        if (question.options && question.options.includes(raw)) {
            return raw;
        }
        return base64Decode(raw);
    };

    const isValidQuestion = (question) => {
        if (!question || typeof question.q !== 'string' || !Array.isArray(question.options)) return false;
        if (question.options.length < 2 || !question.options.every(option => typeof option === 'string')) return false;
        const answer = getAnswer(question);
        return typeof answer === 'string' && question.options.includes(answer);
    };

    const cleanQuestionText = (value) => String(value ?? '')
        .replaceAll('â€™', '\'')
        .replaceAll('â„ƒ', '°C');

    const prepareQuestion = (question) => ({
        ...question,
        q: cleanQuestionText(question.q),
        options: question.options.map(cleanQuestionText),
        answer: cleanQuestionText(question.answer),
        explanation: cleanQuestionText(question.explanation)
    });

    const fetchWithTimeout = (url, timeoutMs = 8000) => {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), timeoutMs);
        return fetch(url, { method: 'GET', signal: controller.signal })
            .finally(() => clearTimeout(timeout));
    };

    const updateOnlineStatus = () => {
        state.onlineStatus = navigator.onLine;
        const indicator = document.getElementById('networkIndicator');
        if (indicator) {
            if (state.onlineStatus) {
                indicator.innerHTML = '<i class="fa-solid fa-wifi" style="color: #39ff14;"></i> SYNC ONLINE';
                indicator.classList.remove('offline');
            } else {
                indicator.innerHTML = '<i class="fa-solid fa-wifi" style="color: #ff416c;"></i> LOCAL OFFLINE';
                indicator.classList.add('offline');
            }
        }
    };
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);

    // ================= GAMIFICATION SYSTEM =================
    const loadGamificationStats = () => {
        const savedXp = localStorage.getItem('giddys_xp');
        const savedStreak = localStorage.getItem('giddys_streak');
        const savedLastActive = localStorage.getItem('giddys_last_active');
        const savedCoins = localStorage.getItem('giddys_coins');

        if (savedXp) state.xp = parseInt(savedXp);
        if (savedCoins) state.coins = parseInt(savedCoins);

        if (savedLastActive) {
            const today = new Date().toDateString();
            const lastActive = new Date(savedLastActive).toDateString();

            if (today !== lastActive) {
                const diffTime = Math.abs(new Date(today) - new Date(savedLastActive));
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

                if (diffDays === 1) {
                    state.streak = parseInt(savedStreak || 1) + 1;
                    showToast(`Great job! Daily study streak increased to ${state.streak} days!`, 'success');
                } else if (diffDays > 1) {
                    state.streak = 1;
                }
            } else {
                state.streak = parseInt(savedStreak || 1);
            }
        }
        localStorage.setItem('giddys_streak', state.streak);
        localStorage.setItem('giddys_last_active', new Date().toISOString());

        updateDashboardStats();
    };

    const addRewards = (xpReward, coinReward) => {
        state.xp += xpReward;
        state.coins += coinReward;
        localStorage.setItem('giddys_xp', state.xp);
        localStorage.setItem('giddys_coins', state.coins);
        
        updateDashboardStats();
        checkBadges();
    };

    const checkBadges = () => {
        const badges = [];
        if (state.xp >= 100) badges.push({ id: 'bronze', name: 'Apprentice', icon: 'fa-graduation-cap', color: '#cd7f32' });
        if (state.xp >= 500) badges.push({ id: 'silver', name: 'Master Mind', icon: 'fa-book-open-reader', color: '#c0c0c0' });
        if (state.xp >= 1000) badges.push({ id: 'gold', name: 'Scholar', icon: 'fa-award', color: '#ffd700' });
        if (state.streak >= 3) badges.push({ id: 'streak', name: 'Streak Master', icon: 'fa-fire', color: '#ff416c' });

        state.unlockedBadges = badges;
        localStorage.setItem('giddys_badges', JSON.stringify(badges));
        renderBadges();
    };

    const renderBadges = () => {
        const list = document.getElementById('unlockedBadgesList');
        if (!list) return;
        
        if (state.unlockedBadges.length === 0) {
            list.innerHTML = `<p style="color: #94a3b8; font-size: 0.85rem; text-align: center;">No badges unlocked yet. Keep studying!</p>`;
            return;
        }

        list.innerHTML = state.unlockedBadges.map(badge => `
            <div class="badge-pill" style="border: 1px solid ${badge.color}33; background: ${badge.color}0a;">
                <i class="fa-solid ${badge.icon}" style="color: ${badge.color};"></i>
                <div class="badge-info">
                    <strong>${badge.name}</strong>
                    <span>Level Unlocked</span>
                </div>
            </div>
        `).join('');
    };

    const updateDashboardStats = () => {
        const xpEl = document.getElementById('scholasticXp');
        const streakEl = document.getElementById('dailyStreakDisplay');
        const coinEl = document.getElementById('intellectCoins');
        
        if (xpEl) xpEl.innerText = `${state.xp} XP`;
        if (streakEl) streakEl.innerText = `${state.streak} Days`;
        if (coinEl) coinEl.innerText = state.coins;
    };

    // ================= VIEW ROUTER & SKELETONS =================
    const showPanel = (panelId) => {
        document.querySelectorAll('.view-panel').forEach(panel => {
            panel.style.display = 'none';
        });

        const target = document.getElementById(panelId);
        if (target) {
            target.style.display = panelId === 'splashPage' || panelId === 'authPage' ? 'flex' : 'block';
        }
    };

    window.showAuthPage = () => showPanel('authPage');
    window.openSubjectPanel = () => {
        showPanel('subjectRouter');
        document.getElementById('subjectSearch').value = '';
        filterSubjects();
    };
    window.returnToMenu = () => {
        if (state.timer) {
            clearInterval(state.timer);
            state.timer = null;
        }
        showPanel('appDashboard');
        loadGamificationStats();
    };
    window.openDigitalNotes = () => showPanel('notesPanel');
    window.openClassroom = () => showPanel('notesPanel');
    window.openLeaderboard = () => {
        showPanel('leaderboardPanel');
        syncLeaderboardCloud();
    };

    // ================= THEME SYSTEMS =================
    window.toggleTheme = () => {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'light' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('giddys_theme', newTheme);
        
        const icon = document.getElementById('themeToggleIcon');
        if (icon) {
            icon.className = newTheme === 'light' ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
        }
        showToast(`Theme switched to ${newTheme === 'light' ? 'Light Mode' : 'Dark Mode'}`, 'success');
    };

    // ================= AUTHENTICATION UX =================
    window.switchAuthTab = (tab) => {
        const loginForm = document.getElementById('loginForm');
        const signupForm = document.getElementById('signupForm');
        const loginBtn = document.getElementById('loginTabBtn');
        const signupBtn = document.getElementById('signupTabBtn');

        if (tab === 'login') {
            if (loginForm) loginForm.style.display = 'block';
            if (signupForm) signupForm.style.display = 'none';
            if (loginBtn) loginBtn.classList.add('active');
            if (signupBtn) signupBtn.classList.remove('active');
        } else {
            if (loginForm) loginForm.style.display = 'none';
            if (signupForm) signupForm.style.display = 'block';
            if (signupBtn) signupBtn.classList.add('active');
            if (loginBtn) loginBtn.classList.remove('active');
        }
    };

    const evaluatePasswordStrength = (password) => {
        const indicator = document.getElementById('passStrengthBar');
        const text = document.getElementById('passStrengthText');
        if (!indicator) return;

        let strength = 0;
        if (password.length >= 6) strength++;
        if (/[A-Z]/.test(password)) strength++;
        if (/[0-9]/.test(password)) strength++;
        if (/[^A-Za-z0-9]/.test(password)) strength++;

        indicator.className = 'strength-bar-progress';
        if (password.length === 0) {
            indicator.style.width = '0%';
            text.innerText = '';
        } else if (strength <= 1) {
            indicator.style.width = '25%';
            indicator.classList.add('weak');
            text.innerText = 'Weak Password';
            text.style.color = '#ff416c';
        } else if (strength === 2 || strength === 3) {
            indicator.style.width = '60%';
            indicator.classList.add('medium');
            text.innerText = 'Moderate Password';
            text.style.color = '#9d4edd';
        } else {
            indicator.style.width = '100%';
            indicator.classList.add('strong');
            text.innerText = 'Strong Password';
            text.style.color = '#39ff14';
        }
    };

    // FIXED: Better error mapping for auth
    const getAuthErrorMessage = (error) => {
        const code = error.code || '';
        const message = error.message || '';
        
        if (code === 'auth/network-request-failed') return 'Network error. Check your connection and try again.';
        if (code === 'auth/invalid-email') return 'Invalid email format. Please enter a valid email address.';
        if (code === 'auth/user-disabled') return 'This account has been disabled. Contact support.';
        if (code === 'auth/user-not-found') return 'No account found with this email. Please sign up first.';
        if (code === 'auth/wrong-password') return 'Incorrect password. Please try again or reset your password.';
        if (code === 'auth/email-already-in-use') return 'An account already exists with this email. Please log in instead.';
        if (code === 'auth/weak-password') return 'Password is too weak. Use at least 6 characters with letters and numbers.';
        if (code === 'auth/invalid-credential') return 'Invalid login credentials. Please check your email and password.';
        if (code === 'auth/too-many-requests') return 'Too many failed attempts. Please try again later.';
        if (code === 'auth/operation-not-allowed') return 'Email sign-in is not enabled for this project. Enable it in Firebase Console > Authentication > Sign-in method.';
        return message;
    };

    window.signUpAccount = () => {
        const u = document.getElementById("signupUsername").value.trim();
        const e = document.getElementById("signupEmail").value.trim();
        const p = document.getElementById("signupPassword").value;
        const btn = document.querySelector("#signupForm .auth-btn-primary");

        if(!u || !e || !p) {
            showToast("Please fill in all fields.", "warning");
            return;
        }

        btn.disabled = true;
        btn.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> Creating account...`;

        auth.createUserWithEmailAndPassword(e, p)
            .then((userCredential) => { 
                return userCredential.user.updateProfile({
                    displayName: u
                }).then(() => {
                    state.username = u;
                    document.getElementById("welcomeUserDisplay").innerText = u.toUpperCase();
                    showToast("Account registered successfully!", "success");
                    addRewards(50, 5); // Initial XP / Coins signup reward
                    
                    userCredential.user.sendEmailVerification()
                        .then(() => showToast("Verification email sent.", "info"));
                });
            })
            .catch(err => { 
                const friendlyError = getAuthErrorMessage(err);
                document.getElementById("authErr").innerText = friendlyError;
                showToast(friendlyError, "error");
            })
            .finally(() => {
                btn.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-user-plus"></i> Create Account';
            });
    };

    window.loginAccount = () => {
        const e = document.getElementById("loginEmail").value.trim();
        const p = document.getElementById("loginPassword").value;
        const remember = document.getElementById("rememberMe")?.checked;
        const btn = document.querySelector("#loginForm .auth-btn-primary");

        if(!e || !p) {
            showToast("Please enter email and password.", "warning");
            return;
        }

        btn.disabled = true;
        btn.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> Logging in...`;

        // FIXED: Set persistence BEFORE any auth operation, handle errors gracefully
        const persistence = remember ? firebase.auth.Auth.Persistence.LOCAL : firebase.auth.Auth.Persistence.SESSION;

        auth.setPersistence(persistence)
            .then(() => {
                return auth.signInWithEmailAndPassword(e, p);
            })
            .then((userCredential) => {
                state.username = userCredential.user.displayName || e.split('@')[0];
                document.getElementById("welcomeUserDisplay").innerText = state.username.toUpperCase();
                showToast(`Welcome back, ${state.username}!`, "success");
            })
            .catch(err => { 
                const friendlyError = getAuthErrorMessage(err);
                document.getElementById("authErr").innerText = friendlyError;
                showToast(friendlyError, "error");
            })
            .finally(() => {
                btn.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-right-to-bracket"></i> Sign In';
            });
    };

    window.forgotPassword = () => {
        const e = document.getElementById("loginEmail") ? document.getElementById("loginEmail").value.trim() : "";
        if(!e) {
            showToast("Please input your email address in the Sign In form to receive reset instructions.", "warning");
            return;
        }
        
        auth.sendPasswordResetEmail(e)
            .then(() => {
                showToast("Password reset link sent to your registered email.", "success");
            })
            .catch(err => {
                showToast(getAuthErrorMessage(err), "error");
            });
    };

    window.logoutSession = () => {
        if(confirm("Are you sure you want to sign out?")) {
            auth.signOut().then(() => {
                showToast("Signed out.", "info");
            });
        }
    };

    // Listen for Auth changes
    auth.onAuthStateChanged((user) => {
        if(user) {
            state.username = user.displayName || user.email.split('@')[0];
            document.getElementById("welcomeUserDisplay").innerText = state.username.toUpperCase();
            showPanel('appDashboard');
            loadGamificationStats();
        } else {
            state.username = "";
            document.getElementById("welcomeUserDisplay").innerText = "STUDENT PORTAL";
            showPanel('splashPage');
        }
    });

    // ================= CURRICULUM SUBJECT FILTER =================
    window.filterSubjects = () => {
        const query = document.getElementById('subjectSearch').value.toLowerCase();
        document.querySelectorAll('#subjectRouter .hub-card').forEach(card => {
            const subjectName = card.querySelector('h3').innerText.toLowerCase();
            const subjectDesc = card.querySelector('p').innerText.toLowerCase();
            if (subjectName.includes(query) || subjectDesc.includes(query)) {
                card.style.display = 'flex';
            } else {
                card.style.display = 'none';
            }
        });
    };

    // ================= TIMER & QUESTION COUNT CUSTOMIZERS =================
    window.setCustomTimer = (seconds) => {
        state.customDuration = seconds;
        document.querySelectorAll('.timer-opt').forEach(btn => {
            btn.classList.remove('active');
        });
        const targetBtn = document.querySelector(`.timer-opt[data-seconds="${seconds}"]`);
        if (targetBtn) targetBtn.classList.add('active');
        const mins = Math.round(seconds / 60);
        showToast(`Timer set to ${mins} minutes.`, 'success');
    };

    window.setCustomQuestionCount = (count) => {
        state.customQuestionCount = count;
        document.querySelectorAll('.qcount-opt').forEach(btn => {
            btn.classList.remove('active');
        });
        const targetBtn = document.querySelector(`.qcount-opt[data-count="${count}"]`);
        if (targetBtn) targetBtn.classList.add('active');
        showToast(`Practice test set to ${count} questions.`, 'success');
    };

    // NEW: Question count selector
    window.setQuestionCount = (count) => {
        state.questionCount = count;
        document.querySelectorAll('.question-count-opt').forEach(btn => {
            btn.classList.remove('active');
        });
        const targetBtn = document.querySelector(`.question-count-opt[data-count="${count}"]`);
        if (targetBtn) targetBtn.classList.add('active');
        showToast(`Question count set to ${count}.`, 'success');
    };

    // ================= CBT QUIZ ENGINE =================
    window.bootCbtExam = (subject) => {
        showPanel('activeQuizLayer');
        document.getElementById("panelSubjectTitle").innerText = `${subject.toUpperCase()} PRACTICE TEST`;
        document.getElementById("targetQuestionText").innerText = "Loading questions...";
        document.getElementById("targetOptionsBox").innerHTML = "";
        document.getElementById("nextStepBtn").disabled = true;
        document.getElementById("skipBtn").disabled = true; // NEW
        document.getElementById("cbtEvaluationText").innerHTML = "";

        // Reset Quiz State
        state.currentSubject = subject;
        state.currentIndex = 0;
        state.score = 0;
        state.selectedAnswers = {};
        state.flaggedQuestions.clear();
        state.timeRemaining = state.customDuration;

        // Clear active timers safely (Timer Leak Fix)
        if (state.timer) {
            clearInterval(state.timer);
            state.timer = null;
        }

        // Display loading skeletons in Options Box
        const skeletons = Array(4).fill(0).map(() => `<div class="skeleton" style="height: 52px; border-radius: 16px; margin-bottom: 14px;"></div>`).join('');
        document.getElementById("targetOptionsBox").innerHTML = skeletons;

        const BIN_ID = "6a5231e2da38895dfe4f1fd1"; 

        // This bin must be configured for public read access. Never place a JSONBin master key in this app.
        fetchWithTimeout(`https://api.jsonbin.io/v3/b/${BIN_ID}/latest`)
        .then(response => {
            if (!response.ok) throw new Error("Cloud question bank unavailable - Using local dataset");
            return response.json();
        })
        .then(cloudData => {
            const fullDatabase = cloudData.record || {};
            let loadedPool = Array.isArray(fullDatabase[subject]) ? fullDatabase[subject] : [];
            // If cloud provides fewer questions than requested, supplement with offline data
            if (loadedPool.length < state.customQuestionCount) {
                const offlinePool = offlineDatabase[subject] || [];
                loadedPool = loadedPool.concat(offlinePool).slice(0, state.customQuestionCount);
            }
            if (loadedPool.length === 0) {
                showToast("Loaded local practice questions.", "warning");
                initializeQuizSequence([]);
                return;
            }
            initializeQuizSequence(loadedPool);
        })
        .catch(err => {
            console.warn("JSONBin network access fallback activated. Details:", err.message);
            showToast("Offline: Loaded local practice questions.", "warning");
            // Fallback to local offline questions
            const loadedPool = offlineDatabase[subject] || [];
            initializeQuizSequence(loadedPool);
        });
        
    };

    const formatTime = (totalSeconds) => {
        const mins = Math.floor(totalSeconds / 60);
        const secs = totalSeconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    const initializeQuizSequence = (pool) => {
        const validPool = Array.isArray(pool) ? pool.map(prepareQuestion).filter(isValidQuestion) : [];
        if (validPool.length === 0) {
            document.getElementById("targetQuestionText").innerText = "No questions found for this subject.";
            document.getElementById("targetOptionsBox").innerHTML = "";
            document.getElementById("nextStepBtn").disabled = true;
            document.getElementById("skipBtn").disabled = true; // NEW
            return;
        }

        // Clone array before shuffling to fix Question Randomization Bug
        const clonedPool = cloneAndShuffle(validPool);
        state.quizSequence = clonedPool.slice(0, state.customQuestionCount);

        document.getElementById("nextStepBtn").disabled = false;
        document.getElementById("skipBtn").disabled = false; // NEW
        renderExamQuestionRow(); 
        triggerTimerLoop();
        renderProgressGrid();
    };

    const renderExamQuestionRow = () => {
        document.getElementById("cbtEvaluationText").innerText = "";
        
        // Progress Bar Calculation Fix: (currentIndex + 1) / total
        const total = state.quizSequence.length;
        const pct = ((state.currentIndex + 1) / total) * 100;
        document.getElementById("quizIndicator").style.width = `${pct}%`;

        const currentQuestion = state.quizSequence[state.currentIndex];
        document.getElementById("targetQuestionText").innerText = `Question ${state.currentIndex + 1} of ${total}\n\n${currentQuestion.q}`;

        const box = document.getElementById("targetOptionsBox");
        box.innerHTML = "";

        // Clone and Shuffle options
        const randomizedOptions = cloneAndShuffle(currentQuestion.options);

        // Render options buttons
        randomizedOptions.forEach(opt => {
            const btn = document.createElement("button");
            btn.className = "opt-row";
            btn.innerText = opt;
            btn.setAttribute('data-option', opt);
            
            // Re-apply styles if user previously answered this question (for reviewing answers)
            const previousSelection = state.selectedAnswers[state.currentIndex];
            if (previousSelection && previousSelection !== 'skipped') {
                btn.disabled = true;
                const correctValue = getAnswer(currentQuestion);
                if (opt === correctValue) btn.classList.add("correct");
                if (opt === previousSelection && opt !== correctValue) btn.classList.add("wrong");
            }

            box.appendChild(btn);
        });

        // Event delegation on the parent container (Memory Leak Fix)
        box.onclick = (e) => {
            const clickedBtn = e.target.closest('.opt-row');
            if (!clickedBtn || clickedBtn.disabled) return;
            
            const selection = clickedBtn.getAttribute('data-option');
            verifySelectionScore(clickedBtn, selection);
        };

        // Show explanation if already answered
        if (state.selectedAnswers[state.currentIndex] !== undefined && state.selectedAnswers[state.currentIndex] !== 'skipped') {
            const selection = state.selectedAnswers[state.currentIndex];
            const correctValue = getAnswer(currentQuestion);
            showEvaluationFeedback(selection, correctValue);
        }

        // Toggle Flag Button UI state
        const flagBtn = document.getElementById('flagQuestionBtn');
        if (flagBtn) {
            if (state.flaggedQuestions.has(state.currentIndex)) {
                flagBtn.innerHTML = '<i class="fa-solid fa-flag" style="color: #ff007f;"></i> Flagged';
                flagBtn.classList.add('flagged');
            } else {
                flagBtn.innerHTML = '<i class="fa-regular fa-flag"></i> Flag Question';
                flagBtn.classList.remove('flagged');
            }
        }

        updateProgressGridActive();
    };

    const verifySelectionScore = (element, selection) => {
        // Record choice
        state.selectedAnswers[state.currentIndex] = selection;

        const currentQuestion = state.quizSequence[state.currentIndex];
        const correctValue = getAnswer(currentQuestion);

        // Highlight options
        document.querySelectorAll(".opt-row").forEach(el => {
            if(el.getAttribute('data-option') === correctValue) el.classList.add("correct");
            el.disabled = true;
        });

        if(selection === correctValue) {
            element.classList.add("correct");
            state.score++;
        } else {
            element.classList.add("wrong");
        }

        showEvaluationFeedback(selection, correctValue);
        updateProgressGridActive();

        // Smooth scroll to the Next Question button after feedback
        const nextBtn = document.getElementById('nextStepBtn');
        if (nextBtn) {
            nextBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    };

    const showEvaluationFeedback = (selection, correctValue) => {
        const currentQuestion = state.quizSequence[state.currentIndex];
        const explanation = currentQuestion.explanation || "No explanation provided.";
        
        if (selection === correctValue) {
            document.getElementById("cbtEvaluationText").innerHTML = `
                <span style='color: #39ff14; font-weight:700;'>✓ Correct!</span>
                <p style="margin-top: 8px; color: var(--color-text-secondary); font-size: 0.9rem; font-weight: normal;">${escapeHtml(explanation)}</p>
            `;
        } else {
            document.getElementById("cbtEvaluationText").innerHTML = `
                <span style='color: #ff416c; font-weight:700;'>✗ Incorrect.</span>
                <p style="margin-top: 8px; color: var(--color-text-secondary); font-size: 0.9rem; font-weight: normal;">
                    The correct answer is: <strong>${escapeHtml(correctValue)}</strong>.
                    <br><span style="color: var(--color-text-muted); font-size: 0.85rem;">Explanation: ${escapeHtml(explanation)}</span>
                </p>
            `;
        }
    };

    window.forwardQuestionStep = () => {
        // MODIFIED: Allow moving forward even if not answered (but not auto-completing)
        // If current question not answered, just show toast and return (original behavior preserved)
        if(state.selectedAnswers[state.currentIndex] === undefined) { 
            showToast("Please select an answer or skip.", "warning"); 
            return; 
        }

        state.currentIndex++;
        if(state.currentIndex >= state.quizSequence.length) {
            completeCbtExam();
        } else {
            renderExamQuestionRow();
            document.getElementById("activeQuizLayer").scrollTop = 0;
        }
    };

    window.skipQuestionStep = () => {
        if (state.selectedAnswers[state.currentIndex] === undefined) {
            state.selectedAnswers[state.currentIndex] = 'skipped';
        }
        showToast("Question skipped.", "info");
        state.currentIndex++;
        if (state.currentIndex >= state.quizSequence.length) {
            completeCbtExam();
        } else {
            renderExamQuestionRow();
            document.getElementById("activeQuizLayer").scrollTop = 0;
        }
    };

    // Flag Question for Review
    window.toggleFlagQuestion = () => {
        if (state.flaggedQuestions.has(state.currentIndex)) {
            state.flaggedQuestions.delete(state.currentIndex);
            showToast("Question unflagged.", "info");
        } else {
            state.flaggedQuestions.add(state.currentIndex);
            showToast("Question flagged.", "warning");
        }
        renderExamQuestionRow();
        renderProgressGrid();
    };

    // Progress grid drawer for quick jump
    const renderProgressGrid = () => {
        const grid = document.getElementById('progressReviewGrid');
        if (!grid) return;

        grid.innerHTML = state.quizSequence.map((_, idx) => {
            let statusClass = 'unanswered';
            if (state.selectedAnswers[idx] === 'skipped') statusClass = 'skipped';
            else if (state.selectedAnswers[idx] !== undefined) statusClass = 'answered';
            
            if (state.flaggedQuestions.has(idx)) statusClass = 'flagged';

            return `
                <button class="grid-node ${statusClass}" onclick="window.jumpToQuestion(${idx})">
                    ${idx + 1}
                </button>
            `;
        }).join('');
    };

    const updateProgressGridActive = () => {
        renderProgressGrid();
        const nodes = document.querySelectorAll('#progressReviewGrid .grid-node');
        if (nodes[state.currentIndex]) {
            nodes[state.currentIndex].classList.add('active-node');
        }
    };

    window.jumpToQuestion = (idx) => {
        // MODIFIED: Prevent jumping to unanswered future questions (sequential enforcement)
        // Allow jumping back, or to current, but not forward beyond answered+1
        const maxAllowed = Object.keys(state.selectedAnswers).length;
        if (idx > maxAllowed) {
            showToast("Answer the current question first before jumping ahead.", "warning");
            return;
        }
        
        state.currentIndex = idx;
        renderExamQuestionRow();
        document.getElementById("activeQuizLayer").scrollTop = 0;
    };

    const triggerTimerLoop = () => {
        if (state.timer) clearInterval(state.timer);
        
        const el = document.getElementById("examTimer");
        el.innerText = "Time Remaining: " + formatTime(state.timeRemaining);
        state.timer = setInterval(() => {
            state.timeRemaining--;
            el.innerText = "Time Remaining: " + formatTime(state.timeRemaining);
            
            if(state.timeRemaining <= 0) { 
                clearInterval(state.timer);
                state.timer = null;
                showToast("Time is up!", "error");
                completeCbtExam();
            }
        }, 1000);
    };

    const completeCbtExam = () => {
        if (state.timer) {
            clearInterval(state.timer);
            state.timer = null;
        }

        document.getElementById("nextStepBtn").disabled = true;
        document.getElementById("skipBtn").disabled = true; // NEW
        document.getElementById("quizIndicator").style.width = "100%";
        document.getElementById("targetQuestionText").innerText = "Test complete! Saving results...";
        document.getElementById("targetOptionsBox").innerHTML = "";

        const finalScore = state.score;
        const totalQs = state.quizSequence.length;
        const percentage = Math.round((finalScore / totalQs) * 100);

        document.getElementById("cbtEvaluationText").innerHTML = `
            <div style="text-align: center; padding: 10px;">
                <h4 style="color:#00f2fe; margin-bottom:10px;">Test Results</h4>
                <p>Accuracy: <strong style='color:#39ff14; font-size:1.5rem;'>${percentage}%</strong></p>
                <p style="margin-top:5px; color:#94a3b8;">Score: ${finalScore}/${totalQs} correct</p>
            </div>
        `;

        // Save performance metrics to cloud
        saveCbtPerformanceMetric(finalScore, totalQs, percentage);

        // Add Gamification awards
        const xpGained = finalScore * 20 + 20; // 20 XP per correct answer + 20 participation XP
        const coinsGained = Math.floor(finalScore * 1.5);
        addRewards(xpGained, coinsGained);
        
        showToast(`Earned +${xpGained} XP, +${coinsGained} Coins.`, 'success');

        setTimeout(returnToMenu, 5000);
    };

    const saveCbtPerformanceMetric = (score, total, percentage) => {
        const finalUser = state.username || "Student";
        const currentUser = auth.currentUser;
        
        // Always cache locally first (for offline support)
        const localScores = JSON.parse(localStorage.getItem('giddys_local_scores') || '[]');
        localScores.push({
            username: finalUser,
            score: parseInt(score),
            total: parseInt(total),
            percentage: percentage,
            time: new Date().toISOString(),
            subject: state.currentSubject
        });
        localStorage.setItem('giddys_local_scores', JSON.stringify(localScores));

        if (!state.onlineStatus || !currentUser) return; // Keep local data if the connection or session is unavailable

        db.collection("scores").add({
            username: finalUser,
            userId: currentUser.uid,
            score: parseInt(score),
            total: parseInt(total),
            percentage: percentage,
            time: new Date().toISOString(),
            subject: state.currentSubject
        }).then(() => { 
            console.log("Analytics saved in cloud."); 
        }).catch(err => { 
            console.error("Cloud analytics failure:", err); 
        });
    };

    // ================= BOOKMARK QUESTIONS =================
    window.bookmarkCurrentQuestion = () => {
        if (state.quizSequence.length === 0) return;
        const currentQ = state.quizSequence[state.currentIndex];
        
        const bookmarks = JSON.parse(localStorage.getItem('giddys_bookmarks') || '[]');
        
        // Prevent duplicates
        const exists = bookmarks.some(b => b.q === currentQ.q);
        if (exists) {
            showToast("This question is already bookmarked.", "info");
            return;
        }

        bookmarks.push({
            q: currentQ.q,
            options: currentQ.options,
            answer: currentQ.answer,
            explanation: currentQ.explanation,
            subject: state.currentSubject
        });

        localStorage.setItem('giddys_bookmarks', JSON.stringify(bookmarks));
        showToast("Question bookmarked.", "success");
        renderBookmarksList();
    };

    const renderBookmarksList = () => {
        const container = document.getElementById('bookmarksListContainer');
        if (!container) return;

        const bookmarks = JSON.parse(localStorage.getItem('giddys_bookmarks') || '[]');
        if (bookmarks.length === 0) {
            container.innerHTML = `<p style="color: #94a3b8; text-align:center;">No bookmarked study questions yet.</p>`;
            return;
        }

        container.innerHTML = bookmarks.map((b, idx) => `
            <div class="note-block">
                <span class="subject-tag">${escapeHtml(b.subject).toUpperCase()} QUESTION</span>
                <h4 style="color:#00f2fe; margin-top:8px; margin-bottom:8px;">${escapeHtml(b.q)}</h4>
                <p style="color:#94a3b8; font-size:0.85rem;">Correct Answer: <strong>${escapeHtml(getAnswer(b))}</strong></p>
                <p style="color:#cbd5e1; font-size:0.85rem; margin-top:5px;">Explanation: ${escapeHtml(b.explanation)}</p>
                <button class="remove-btn" onclick="window.removeBookmark(${idx})">
                    <i class="fa-solid fa-trash-can"></i> Remove
                </button>
            </div>
        `).join('');
    };

    window.removeBookmark = (idx) => {
        const bookmarks = JSON.parse(localStorage.getItem('giddys_bookmarks') || '[]');
        bookmarks.splice(idx, 1);
        localStorage.setItem('giddys_bookmarks', JSON.stringify(bookmarks));
        showToast("Bookmark removed.", "info");
        renderBookmarksList();
    };

    // ================= LEADERBOARD =================
    function syncLeaderboardCloud() {
        const box = document.getElementById("cloudLeaderboardBox");
        
        // Show skeleton loading bars
        box.innerHTML = Array(5).fill(0).map(() => `
            <div class="skeleton" style="height: 52px; border-radius: 14px; margin-bottom: 12px; max-width: 900px; margin-left: auto; margin-right: auto;"></div>
        `).join('');

        if (!state.onlineStatus) {
            // Local Offline scores simulation
            const localScores = JSON.parse(localStorage.getItem('giddys_local_scores') || '[]');
            localScores.sort((a,b) => b.percentage - a.percentage || b.score - a.score || new Date(a.time) - new Date(b.time));
            renderLeaderboardRows(localScores.slice(0, 10), true);
            return;
        }

        // Query Firestore ordered by percentage
        db.collection("scores")
            .orderBy("percentage", "desc")
            .limit(30) // Pull a bit more to sort safely on client and prevent index configuration errors
            .get()
            .then(snapshots => {
                const results = [];
                snapshots.forEach(doc => {
                    results.push(doc.data());
                });

                // Apply client-side multi-tier sorting to guarantee tiebreaker correctness without complex indices:
                // 1. Percentage DESC
                // 2. Score DESC
                // 3. Time ASC (earlier submissions win ties)
                results.sort((a, b) => {
                    if (b.percentage !== a.percentage) return b.percentage - a.percentage;
                    if (b.score !== a.score) return b.score - a.score;
                    return new Date(a.time) - new Date(b.time);
                });

                renderLeaderboardRows(results.slice(0, 10), false);
            })
            .catch(err => { 
                console.error("Leaderboard query err:", err);
                const localScores = JSON.parse(localStorage.getItem('giddys_local_scores') || '[]');
                if (localScores.length) {
                    localScores.sort((a, b) => b.percentage - a.percentage || b.score - a.score || new Date(a.time) - new Date(b.time));
                    renderLeaderboardRows(localScores.slice(0, 10), true);
                    showToast("Live leaderboard unavailable. Showing your saved results.", "warning");
                } else {
                    box.innerHTML = "<div style='color:#ff416c; text-align:center;'>Leaderboard is unavailable right now. Please try again later.</div>";
                }
            });
    }

    const renderLeaderboardRows = (data, isOfflineMode) => {
        const box = document.getElementById("cloudLeaderboardBox");
        if (data.length === 0) {
            box.innerHTML = "<div style='color:#94a3b8; text-align:center;'>No scores recorded yet. Take a practice test to get on the leaderboard!</div>";
            return;
        }

        let blueprint = isOfflineMode ? `<div style="text-align:center; color:#ffd700; font-size:0.8rem; margin-bottom:12px;"><i class="fa-solid fa-cloud-slash"></i> Offline Mode: Displaying Saved Scores</div>` : '';
        let lineRank = 1;
        
        data.forEach(row => {
            row.username = escapeHtml(row.username || 'Student');
            let badgeSymbol = `🏅 Rank ${lineRank}`;
            let borderHighlight = "rgba(0, 242, 254, 0.1)";
            if(lineRank === 1) { badgeSymbol = "🥇 Rank 1"; borderHighlight = "rgba(255, 215, 0, 0.3)"; }
            if(lineRank === 2) { badgeSymbol = "🥈 Rank 2"; borderHighlight = "rgba(192, 192, 192, 0.3)"; }
            if(lineRank === 3) { badgeSymbol = "🥉 Rank 3"; borderHighlight = "rgba(205, 127, 50, 0.3)"; }

            blueprint += `
            <div class="leaderboard-entry" style="border: 1px solid ${borderHighlight};">
                <div>${badgeSymbol} — <span style="color:#00f2fe; font-weight:700;">${row.username || 'Student'}</span></div>
                <div style="font-weight:900; color:#39ff14;">${row.percentage || Math.round((row.score/row.total)*100)}%</div>
            </div>`;
            lineRank++;
        });

        box.innerHTML = blueprint;
    };

    // ================= FULL SCREEN EXAM MODE =================
    window.toggleFullScreen = () => {
        const container = document.querySelector('.phone-container');
        if (!document.fullscreenElement) {
            container.requestFullscreen().catch(err => {
                showToast("Full-screen mode request blocked.", "warning");
            });
        } else {
            document.exitFullscreen();
        }
    };

    // Listen for full screen state to adapt view
    document.addEventListener('fullscreenchange', () => {
        const btn = document.getElementById('fullScreenExamBtn');
        if (!btn) return;
        if (document.fullscreenElement) {
            btn.innerHTML = '<i class="fa-solid fa-compress"></i> Window Mode';
        } else {
            btn.innerHTML = '<i class="fa-solid fa-expand"></i> Full Screen';
        }
    });

    // ================= KEYBOARD & ACCESSIBILITY SHORTCUTS =================
    document.addEventListener('keydown', (e) => {
        // Exclude inputs from shortcut triggers
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

        // Only listen in Active Quiz panel
        const quizLayer = document.getElementById('activeQuizLayer');
        if (quizLayer.style.display !== 'block' && quizLayer.style.display !== 'flex') return;

        // Select Option: Keys 1 to 4
        if (e.key >= '1' && e.key <= '4') {
            const index = parseInt(e.key) - 1;
            const options = document.querySelectorAll('#targetOptionsBox .opt-row');
            if (options[index] && !options[index].disabled) {
                options[index].click();
                showToast(`Selected Option ${e.key}`, 'info');
            }
        }

        // Flag Question: Key 'f' or 'F'
        if (e.key === 'f' || e.key === 'F') {
            window.toggleFlagQuestion();
        }

        // Skip Question: Key 's' or 'S'
        if (e.key === 's' || e.key === 'S') {
            window.skipQuestionStep();
        }

        // Next Question: Enter Key
        if (e.key === 'Enter') {
            const nextBtn = document.getElementById('nextStepBtn');
            if (nextBtn && !nextBtn.disabled) {
                nextBtn.click();
            }
        }
        
        // NEW: Skip Question: Key 's' or 'S'
        if (e.key === 's' || e.key === 'S') {
            const skipBtn = document.getElementById('skipBtn');
            if (skipBtn && !skipBtn.disabled) {
                skipBtn.click();
            }
        }
    });

    // Global initializer on DOM Content loaded
    document.addEventListener("DOMContentLoaded", () => {
        // Check saved theme
        const savedTheme = localStorage.getItem('giddys_theme') || 'dark';
        document.documentElement.setAttribute('data-theme', savedTheme);
        const icon = document.getElementById('themeToggleIcon');
        if (icon) {
            icon.className = savedTheme === 'light' ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
        }

        // Network Status Check
        updateOnlineStatus();

        // Password strength live evaluator listener
        const passInput = document.getElementById('signupPassword');
        if (passInput) {
            passInput.addEventListener('input', (e) => evaluatePasswordStrength(e.target.value));
        }

        // Initialize UI lists
        renderBookmarksList();
        checkBadges();
    });

})();
