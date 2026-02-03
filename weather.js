// Weather Display Functions
class WeatherDisplay {
    constructor() {
        this.currentWeather = null;
        this.unit = localStorage.getItem('preferredUnit') || 'metric';
    }
    
    // Display current weather
    async displayCurrentWeather(data) {
        if (!data) {
            console.error('No weather data provided');
            return;
        }
        
        this.currentWeather = data;
        
        console.log('Displaying weather for:', data.name);
        
        // Update basic info
        this.updateElement('cityName', `${data.name}, ${data.sys?.country || ''}`);
        this.updateElement('currentTemp', this.formatTemperature(data.main.temp));
        this.updateElement('weatherDesc', data.weather[0]?.description || '--');
        
        // Update weather icon
        this.updateWeatherIcon(data.weather[0]?.icon || '01d');
        
        // Update additional details
        this.updateWeatherDetails(data);
        
        // Update last updated time
        this.updateLastUpdated();
        
        // Display forecast if available
        if (data.forecast && data.forecast.length > 0) {
            this.displayHourlyForecast(data.forecast);
        }
    }
    
    // Safe element update
    updateElement(elementId, text) {
        const element = document.getElementById(elementId);
        if (element) {
            element.textContent = text;
        } else {
            console.warn(`Element with id '${elementId}' not found`);
        }
    }
    
    // Update weather icon
    updateWeatherIcon(iconCode) {
        const iconElements = [
            document.getElementById('currentIcon'),
            document.querySelector('.weather-icon i'),
            document.querySelector('.temp-icon i')
        ].filter(el => el);
        
        if (iconElements.length > 0) {
            const iconClass = window.weatherAPI.getWeatherIcon(iconCode);
            iconElements.forEach(element => {
                if (element.tagName === 'I') {
                    element.className = iconClass;
                } else {
                    element.innerHTML = `<i class="${iconClass}"></i>`;
                }
            });
        }
    }
    
    // Format temperature
    formatTemperature(temp) {
        return window.weatherAPI.formatTemperature(temp, this.unit);
    }
    
    // Update weather details
    updateWeatherDetails(data) {
        const windSpeed = data.wind?.speed || 0;
        const windUnit = this.unit === 'metric' ? 'm/s' : 'mph';
        const windSpeedFormatted = this.unit === 'metric' ? windSpeed.toFixed(1) : (windSpeed * 2.237).toFixed(1);
        
        const details = {
            windSpeed: `${windSpeedFormatted} ${windUnit}`,
            humidity: `${data.main?.humidity || 0}%`,
            feelsLike: this.formatTemperature(data.main?.feels_like || data.main?.temp),
            pressure: `${data.main?.pressure || 0} hPa`,
            visibility: `${((data.visibility || 0) / 1000).toFixed(1)} km`
        };
        
        // Update DOM elements if they exist
        Object.keys(details).forEach(key => {
            this.updateElement(key, details[key]);
        });
    }
    
    // Update last updated time
    updateLastUpdated() {
        const now = new Date();
        const timeString = now.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        this.updateElement('lastUpdated', `Updated ${timeString}`);
    }
    
    // Display hourly forecast
    displayHourlyForecast(forecastData) {
        const containers = [
            document.getElementById('hourlyForecast'),
            document.getElementById('hourlyTimeline'),
            document.querySelector('.hourly-scroll')
        ].filter(container => container !== null);
        
        if (containers.length === 0) {
            console.warn('No hourly forecast container found');
            return;
        }
        
        const container = containers[0];
        container.innerHTML = '';
        
        (forecastData || []).slice(0, 8).forEach(hour => {
            const time = new Date(hour.dt * 1000);
            const hourElement = document.createElement('div');
            hourElement.className = 'hour-item';
            
            const hourTime = time.getHours().toString().padStart(2, '0') + ':00';
            const iconClass = window.weatherAPI.getWeatherIcon(hour.weather[0]?.icon || '01d');
            const temp = this.formatTemperature(hour.main?.temp || 0);
            
            hourElement.innerHTML = `
                <div class="hour">${hourTime}</div>
                <div class="hour-icon">
                    <i class="${iconClass}"></i>
                </div>
                <div class="hour-temp">${temp}</div>
            `;
            
            container.appendChild(hourElement);
        });
    }
}

// Initialize weather display
const weatherDisplay = new WeatherDisplay();

// Global weather functions
async function getWeatherByCity(city) {
    try {
        console.log('Getting weather for city:', city);
        showLoading();
        
        const data = await window.weatherAPI.getCurrentWeather(city);
        
        if (data) {
            await weatherDisplay.displayCurrentWeather(data);
            
            // Save last searched city
            localStorage.setItem('lastSearchedCity', city);
            
            // Clear any error messages
            const errorEl = document.getElementById('weatherError');
            if (errorEl) errorEl.remove();
            
            console.log('Weather data displayed successfully');
        }
        
    } catch (error) {
        console.error('Error getting weather:', error);
        showError(error.message || 'Failed to fetch weather data');
    } finally {
        hideLoading();
    }
}

async function getCurrentLocationWeather() {
    if (!navigator.geolocation) {
        showError('Geolocation is not supported by your browser');
        return;
    }
    
    showLoading();
    
    navigator.geolocation.getCurrentPosition(
        async (position) => {
            try {
                const { latitude, longitude } = position.coords;
                console.log('Getting weather for location:', latitude, longitude);
                
                const data = await window.weatherAPI.getWeatherByCoords(latitude, longitude);
                
                if (data) {
                    await weatherDisplay.displayCurrentWeather(data);
                    localStorage.setItem('lastSearchedCity', data.name);
                }
                
            } catch (error) {
                console.error('Error getting location weather:', error);
                showError('Failed to get weather for your location');
            } finally {
                hideLoading();
            }
        },
        (error) => {
            console.error('Geolocation error:', error);
            showError('Unable to retrieve your location. Please allow location access.');
            hideLoading();
        }
    );
}

// UI Helper Functions
function showLoading() {
    const loadingEl = document.getElementById('loading');
    if (loadingEl) {
        loadingEl.style.display = 'flex';
    }
}

function hideLoading() {
    const loadingEl = document.getElementById('loading');
    if (loadingEl) {
        loadingEl.style.display = 'none';
    }
}

function showError(message) {
    // Remove existing error
    const existingError = document.getElementById('weatherError');
    if (existingError) existingError.remove();
    
    // Create error element
    const errorEl = document.createElement('div');
    errorEl.id = 'weatherError';
    errorEl.style.cssText = `
        position: fixed;
        top: 80px;
        right: 20px;
        background: #f94144;
        color: white;
        padding: 15px 25px;
        border-radius: 10px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 9999;
        display: flex;
        align-items: center;
        gap: 10px;
        animation: slideIn 0.3s ease;
        max-width: 400px;
    `;
    
    errorEl.innerHTML = `
        <i class="fas fa-exclamation-circle"></i>
        <span>${message}</span>
        <button onclick="this.parentElement.remove()" style="margin-left: 10px; background: none; border: none; color: white; cursor: pointer;">
            <i class="fas fa-times"></i>
        </button>
    `;
    
    document.body.appendChild(errorEl);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        if (errorEl.parentElement) errorEl.remove();
    }, 5000);
}

// Export for use in HTML
window.getWeatherByCity = getWeatherByCity;
window.getCurrentLocationWeather = getCurrentLocationWeather;
window.showError = showError;

console.log('Weather.js loaded successfully');