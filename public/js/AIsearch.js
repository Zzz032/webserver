document.addEventListener('DOMContentLoaded', function() {
    const AISearchForm = document.getElementById('AIsearchForm');
    const logoutButton = document.getElementById('logoutButton');
    const dashboardFunction = document.getElementById('dashboardFunction');
    const searchFunction = document.getElementById('searchFunction');
    const AIsearchFunction = document.getElementById('openaiSearchFunction');
    let inactivityTimeout;
    let notificationTimeout;
    let notificationElement;
    let sortOrder = {};

    dashboardFunction.addEventListener('click', function() {
        window.location.href = '/dashboard';
    });

    searchFunction.addEventListener('click', function() {
        window.location.href = '/search_page';
    });

    //AIsearchFunction.addEventListener('click', function() {
    //    window.location.href = '/openai-search-page';
    //});

    function resetInactivityTimeout() {
        clearTimeout(inactivityTimeout);
        clearTimeout(notificationTimeout);

        inactivityTimeout = setTimeout(showInactivityNotification, 25 * 60 * 1000); // 25 minutes
    }

    function showInactivityNotification() {
        notificationElement = document.createElement('div');
        notificationElement.innerHTML = `
            <div id="inactivityOverlay" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0, 0, 0, 0.5); display: flex; justify-content: center; align-items: center;">
                <div id="inactivityNotification" style="background: #fff; padding: 20px; border-radius: 5px; text-align: center;">
                    <p>Are you still here?</p>
                </div>
            </div>
        `;
        document.body.appendChild(notificationElement);

        notificationElement.addEventListener('click', function() {
            document.body.removeChild(notificationElement);
            resetInactivityTimeout();
        });

        notificationTimeout = setTimeout(autoLogout, 5 * 60 * 1000); // 5 minutes
    }

    function autoLogout() {
        if (notificationElement) {
            document.body.removeChild(notificationElement);
        }
        fetch('http://127.0.0.1:5000/logout', {
            method: 'POST',
            credentials: 'include'
        }).then(response => {
            if (response.ok) {
                window.location.href = '/login-signup';
            }
        });
    }

    if (AISearchForm) {
        AISearchForm.addEventListener('submit', function(event) {
            event.preventDefault();
            const query = document.getElementById('query').value.trim();

            // Perform the AI search
            fetch('http://127.0.0.1:5000/openai-search', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ query }),
                credentials: 'include'
            })
            .then(response => response.json())
            .then(data => {
                const resultsContainer = document.getElementById('openaiResults');
                resultsContainer.innerHTML = '';

                if (data && data.results && data.results.length > 0) {
                    data.results.forEach(result => {
                        const resultItem = document.createElement('tr');
                        resultItem.classList.add('result-item');
                        resultItem.innerHTML = `
                            <td>${result.title}</td>
                            <td>${result.description}</td>
                        `;
                        resultsContainer.appendChild(resultItem);
                    });
                } else {
                    resultsContainer.innerHTML = '<tr><td colspan="12">No results found.</td></tr>';
                }
            })
            .catch(error => {
                console.error('Error:', error);
                const resultsContainer = document.getElementById('openaiResults');
                resultsContainer.innerHTML = '<tr><td colspan="12">Error retrieving results.</td></tr>';
            });
        });

        checkAuthentication();
        resetInactivityTimeout();

        document.addEventListener('mousemove', resetInactivityTimeout);
        document.addEventListener('keypress', resetInactivityTimeout);
    }

    if (logoutButton) {
        logoutButton.addEventListener('click', function() {
            fetch('http://127.0.0.1:5000/logout', {
                method: 'POST',
                credentials: 'include'
            })
            .then(response => {
                if (response.ok) {
                    window.location.href = '/login-signup';
                }
            })
            .catch(error => console.error('Error:', error));
        });
    }

    window.addEventListener('unload', function() {
        fetch('http://127.0.0.1:5000/logout', {
            method: 'POST',
            credentials: 'include'
        });
    });

    function checkAuthentication() {
        fetch('http://127.0.0.1:5000/search_data', {
            method: 'GET',
            credentials: 'include'
        })
        .then(response => {
            if (response.status === 401) {
                window.location.href = '/login-signup';
            } else if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            return response.json();
        })
        .then(data => {
            if (data && data.firstname && data.lastname && data.role) {
                document.getElementById('userDisplay').innerText = `${data.firstname} ${data.lastname}`;
                document.getElementById('roleDisplay').innerText = ` [${data.role}]`;
                document.getElementById('AIsearchPage').style.display = 'block';
            } else {
                window.location.href = '/login-signup';
            }
        })
        .catch(error => {
            console.error('Error:', error);
            window.location.href = '/login-signup';
        });
    }

    function logout() {
        fetch('http://127.0.0.1:5000/logout', {
            method: 'POST',
            credentials: 'include'
        })
        .then(response => {
            if (response.ok) {
                window.location.href = '/login-signup';
            }
        })
        .catch(error => console.error('Error:', error));
    }
});
