document.addEventListener('DOMContentLoaded', function() {
    const changePasswordButton = document.getElementById('changePasswordButton');
    const modal = document.getElementById('changePasswordModal');
    const modalCloseButton = document.querySelector('.modal-close-button');
    const formCloseButton = document.querySelector('.form-close-button');

    fetch('/get_user_info', {
        method: 'GET',
        credentials: 'include'
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            const userName = data.firstname;
            const userRole = data.role;

            document.getElementById('userName').innerText = userName;
            document.getElementById('role').innerText = `Role: ${userRole}`;
            document.getElementById('userDisplay').innerText = `${data.firstname} ${data.lastname}`;
            document.getElementById('roleDisplay').innerText = `[${data.role}]`;
        } else {
            window.location.href = '/login-signup';
        }
    })
    .catch(error => {
        console.error('Error fetching user info:', error);
        window.location.href = '/login-signup';
    });

    changePasswordButton.addEventListener('click', function() {
        modal.style.display = 'block';
    });

    modalCloseButton.addEventListener('click', function() {
        modal.style.display = 'none';
    });

    formCloseButton.addEventListener('click', function() {
        modal.style.display = 'none';
    });

    window.addEventListener('click', function(event) {
        if (event.target == modal) {
            modal.style.display = 'none';
        }
    });

    const dashboardFunction = document.getElementById('dashboardFunction');
    const searchFunction = document.getElementById('searchFunction');

    //dashboardFunction.addEventListener('click', function() {
    //    window.location.href = '/dashboard';
    //});

    searchFunction.addEventListener('click', function() {
        window.location.href = '/search_page';
    });
});

function logout() {
    fetch('/logout', {
        method: 'POST',
        credentials: 'include'
    })
    .then(response => {
        if (response.ok) {
            window.location.href = '/login-signup';
        } else {
            console.error('Logout failed');
        }
    })
    .catch(error => {
        console.error('Error during logout:', error);
    });
}
