document.addEventListener('DOMContentLoaded', function() {
    const searchForm = document.getElementById('searchForm');
    const logoutButton = document.getElementById('logoutButton');
    const dashboardFunction = document.getElementById('dashboardFunction');
    const searchFunction = document.getElementById('searchFunction');
    const AIsearchFunction = document.getElementById('AIsearchFunction');
    let inactivityTimeout;
    let notificationTimeout;
    let notificationElement;
    let sortOrder = {};

    dashboardFunction.addEventListener('click', function() {
        window.location.href = '/dashboard';
    });

    //searchFunction.addEventListener('click', function() {
    //    window.location.href = '/search_page';
    //});

    AIsearchFunction.addEventListener('click', function() {
        window.location.href = '/AIsearch';
    });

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

    if (searchForm) {
        searchForm.addEventListener('submit', function(event) {
            event.preventDefault();
            const keyword = document.getElementById('keyword').value.trim();

            // Perform spelling check before search
            fetch('http://127.0.0.1:5000/spell-check', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ text: keyword }),
                credentials: 'include'
            })
            .then(response => response.json())
            .then(data => {
                const suggestionsContainer = document.getElementById('suggestions');
                suggestionsContainer.innerHTML = '';
                if (data.suggestions && data.suggestions.length > 0) {
                    const suggestionElements = data.suggestions.map(suggestion => 
                        `<span class="suggestion" data-suggestion="${suggestion}">${suggestion}</span>`).join(', ');
                    suggestionsContainer.innerHTML = `
                        <p>Did you mean: <span class="suggestions">${suggestionElements}</span></p>
                    `;

                    document.querySelectorAll('.suggestion').forEach(element => {
                        element.style.cursor = 'pointer';
                        element.addEventListener('click', function() {
                            const correctedKeyword = this.getAttribute('data-suggestion');
                            document.getElementById('keyword').value = correctedKeyword;
                            suggestionsContainer.innerHTML = ''; // Remove suggestions
                            performSearch(correctedKeyword);
                        });
                    });
                }
                // Proceed with the original search
                performSearch(keyword);
            })
            .catch(error => {
                console.error('Error:', error);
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

    function performSearch(keyword) {
        fetch('http://127.0.0.1:5000/search', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ keyword }),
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
            const resultsContainer = document.getElementById('productList');
            resultsContainer.innerHTML = '';

            if (data && data.results && data.results.length === 0) {
                resultsContainer.innerHTML = '<tr><td colspan="11">No results found.</td></tr>';
            } else if (data && data.results) {
                const results = data.results;
                renderResults(results);
            } else {
                resultsContainer.innerHTML = '<tr><td colspan="11">Error retrieving results.</td></tr>';
            }
        })
        .catch(error => {
            console.error('Error:', error);
            const resultsContainer = document.getElementById('productList');
            resultsContainer.innerHTML = '<tr><td colspan="11">Error retrieving results.</td></tr>';
        });
    }

    function renderResults(results) {
        const resultsContainer = document.getElementById('productList');
        resultsContainer.innerHTML = '';
        
        results.forEach(item => {
            const resultItem = document.createElement('tr');
            resultItem.classList.add('result-item');
            resultItem.innerHTML = `
                <td class="tooltip" data-fulltext="score">${item.score.toFixed(2)}</td>
                <td class="tooltip" data-fulltext="name">${item.name}</td>
                <td class="tooltip" data-fulltext="vendor">${item.vendor || 'N/A'}</td>
                <td class="tooltip" data-fulltext="generic_name">${item.generic_name || 'N/A'}</td>
                <td class="tooltip" data-fulltext="strength">${item.strength || 'N/A'}</td>
                <td class="tooltip" data-fulltext="size">${item.size || 'N/A'}</td>
                <td class="tooltip" data-fulltext="form">${item.form || 'N/A'}</td>
                <td class="tooltip" data-fulltext="Price">${item.Price || 'N/A'}</td>
                <td class="tooltip" data-fulltext="inventory">${item.inventory || 'N/A'}</td>
                <td class="tooltip" data-fulltext="DIN/NPN">${item['DIN/NPN'] || 'N/A'}</td>
                <td class="tooltip" data-fulltext="status">${item.status || 'N/A'}</td>
                <td><button class="more-info">More</button></td>
            `;
            resultItem.querySelector('.more-info').addEventListener('click', function() {
                let details = resultItem.nextElementSibling;
                if (details && details.classList.contains('item-details')) {
                    details.remove();
                    this.textContent = 'More';
                } else {
                    details = document.createElement('tr');
                    details.classList.add('item-details');
                    details.innerHTML = `
                        <td colspan="12">
                            <div class="details-grid">
                                <div><span>Special handling:</span> ${item.special_handling}</div>
                                <div><span>Narcotic:</span> ${item.narcotic}</div>
                                <div><span>Dating:</span> ${item.dating}</div>
                                <div><span>GST:</span> ${item.GST}</div>
                                <div><span>PST:</span> ${item.PST}</div>
                                <div><span>Narc tel:</span> ${item.narc_tel}</div>
                                <div><span>Formulary:</span> ${item.formulary}</div>
                                <div><span>Expiry date:</span> ${item.expiry_date}</div>
                                <div><span>GTIN/UPC UN:</span> ${item['GTIN/UPC_UN']}</div>
                                <div><span>GTIN/UPC CS:</span> ${item['GTIN/UPC_CS']}</div>
                                <div><span>Measurements:</span> ${item.measurements}</div>
                                <div><span>Specials:</span> ${item.specials}</div>
                                <div><span>Item #:</span> ${item['item#']}</div>
                                <div><span>Quantity/Case:</span> ${item['quantity/case']}</div>
                                <div><span>Drug schedule:</span> ${item.drug_schedule}</div>
                                <div><span>Therapeutic class:</span> ${item.therapeutic_class}</div>
                                <div><span>Product Family Group:</span> ${item.product_family_group}</div>
                                <div><span>Item class:</span> ${item.item_class}</div>
                                <div><span>AIG #:</span> ${item['AIG#']}</div>
                                <div><span>Active ingredients:</span> ${item.active_ingredients}</div>
                                <div><span>Additional info:</span> ${item.additional_info}</div>
                            </div>
                        </td>
                    `;
                    resultItem.after(details);
                    this.textContent = 'Close';
                }
            });
            resultsContainer.appendChild(resultItem);
        });
    }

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
                document.getElementById('searchPage').style.display = 'block';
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

    const resultItems = document.querySelectorAll('.result-item');
    resultItems.forEach(item => {
        const tooltip = item.querySelector('.tooltip');
        tooltip.addEventListener('mouseover', function() {
            const fullText = this.getAttribute('data-fulltext');
            this.setAttribute('data-fulltext', this.innerText);
            this.innerText = fullText;
        });
        tooltip.addEventListener('mouseout', function() {
            const fullText = this.getAttribute('data-fulltext');
            this.setAttribute('data-fulltext', this.innerText);
            this.innerText = fullText.substring(0, 20) + '...';
        });
    });

    // Add event listeners to sort buttons
    document.querySelectorAll('.sortable').forEach(header => {
        header.addEventListener('click', function() {
            const attribute = this.getAttribute('data-attribute');
            sortOrder[attribute] = !sortOrder[attribute];
            sortResults(attribute, sortOrder[attribute]);
        });
    });

    function sortResults(attribute, ascending) {
        const rows = Array.from(document.querySelectorAll('#productList .result-item'));
        const compareFunction = (a, b) => {
            const aValue = a.querySelector(`[data-fulltext="${attribute}"]`).innerText;
            const bValue = b.querySelector(`[data-fulltext="${attribute}"]`).innerText;

            // Check if the values are numeric
            const aNumber = parseFloat(aValue.replace(/,/g, ''));
            const bNumber = parseFloat(bValue.replace(/,/g, ''));

            if (!isNaN(aNumber) && !isNaN(bNumber)) {
                return ascending ? aNumber - bNumber : bNumber - aNumber;
            }

            if (aValue < bValue) {
                return ascending ? -1 : 1;
            }
            if (aValue > bValue) {
                return ascending ? 1 : -1;
            }
            return 0;
        };
        rows.sort(compareFunction);
        const resultsContainer = document.getElementById('productList');
        resultsContainer.innerHTML = '';
        rows.forEach(row => resultsContainer.appendChild(row));
    }
});
