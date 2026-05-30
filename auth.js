// Authentication Settings for FURDTK Studio
// Note: Since this is a static site (GitHub Pages), client-side auth protects the UI.
// To keep it secure, we check credentials using SHA-256 hashes so passwords aren't stored in plain text.

const AUTH_CONFIG = {
    // Default Username: admin
    username: 'admin',
    
    // Default Password: furdtk2026
    // SHA-256 Hash of 'furdtk2026'
    passwordHash: '43a495c34c9c7932ddbcaaac71252774134683a01b4b7274f3ccaa297ed57ba1'
};

// Check if user is already authenticated in this session
if (sessionStorage.getItem('furdtk_auth') === 'true') {
    document.addEventListener('DOMContentLoaded', () => {
        hideLoginScreen();
    });
}

document.addEventListener('DOMContentLoaded', () => {
    const btnLogin = document.getElementById('btn-login');
    const inputUser = document.getElementById('login-username');
    const inputPass = document.getElementById('login-password');
    const errorMsg = document.getElementById('login-error');

    // Trigger login on click
    btnLogin.addEventListener('click', attemptLogin);

    // Trigger login on Enter keypress
    inputPass.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') attemptLogin();
    });
    inputUser.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') attemptLogin();
    });

    async function attemptLogin() {
        const enteredUser = inputUser.value.trim();
        const enteredPass = inputPass.value;

        // Hash the entered password
        const enteredHash = await sha256(enteredPass);

        if (enteredUser === AUTH_CONFIG.username && enteredHash === AUTH_CONFIG.passwordHash) {
            // Save authentication state
            sessionStorage.setItem('furdtk_auth', 'true');
            errorMsg.style.display = 'none';
            hideLoginScreen();
        } else {
            // Display error
            errorMsg.style.display = 'block';
            inputPass.value = '';
            inputPass.focus();
        }
    }
});

function hideLoginScreen() {
    const overlay = document.getElementById('login-overlay');
    if (overlay) {
        overlay.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
        overlay.style.opacity = '0';
        overlay.style.pointerEvents = 'none';
        setTimeout(() => {
            overlay.remove();
        }, 400);
    }
}

// SHA-256 Hash utility
async function sha256(message) {
    const msgBuffer = new TextEncoder().encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}
