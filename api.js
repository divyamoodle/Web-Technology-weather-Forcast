// API Configuration and Integration
const API_CONFIG = {
    BASE_URL: 'https://api.openweathermap.org/data/2.5',
    API_KEY: '9cb179d45712f05f41083dcb897bf5eb', 
    GEO_URL: 'https://api.openweathermap.org/geo/1.0',
    UNITS: localStorage.getItem('preferredUnit') || 'metric',
    ICON_URL: 'https://openweathermap.org/img/wn/'
};

// API Error Messages
const API_ERRORS = {
    401: 'Invalid API key. Please check your API key.',
    404: 'City not found. Please check the city name.',
    429: 'Too many requests. Please try again later.',
    500: 'Server error. Please try again later.',
    502: 'Bad gateway. Please try again later.',
    503: 'Service unavailable. Please try again later.',
    504: 'Gateway timeout. Please try again later.'
};

// Weather Data Cache
const WEATHER_CACHE = {
    data: {},
    timestamp: {},
    
    set: function(key, data) {
        this.data[key] = data;
        this.timestamp[key] = Date.now();
        localStorage.setItem(`weather_cache_${key}`, JSON.stringify(data));
        localStorage.setItem(`weather_cache_time_${key}`, Date.now());
    },
    
    get: function(key) {
        const cacheTime = localStorage.getItem(`weather_cache_time_${key}`);
        if (cacheTime && (Date.now() - parseInt(cacheTime)) < 5 * 60 * 1000) {
            const cachedData = localStorage.getItem(`weather_cache_${key}`);
            if (cachedData) {
                this.data[key] = JSON.parse(cachedData);
                this.timestamp[key] = parseInt(cacheTime);
                return this.data[key];
            }
        }
        return null;
    },
    
    clear: function() {
        this.data = {};
        this.timestamp = {};
    }
};

// Get Current Weather by City
async function getCurrentWeather(city) {
    try {
        console.log(`Fetching weather for: ${city}`);
        
        // Check cache first
        const cacheKey = `${city}_${API_CONFIG.UNITS}`;
        const cached = WEATHER_CACHE.get(cacheKey);
        if (cached) {
            console.log('Using cached weather data');
            return cached;
        }
        
        // Fetch from API
        const response = await fetch(
            `${API_CONFIG.BASE_URL}/weather?q=${encodeURIComponent(city)}&units=${API_CONFIG.UNITS}&appid=${API_CONFIG.API_KEY}`
        );
        
        console.log('API Response status:', response.status);
        
        if (!response.ok) {
            const error = await response.json();
            console.error('API Error:', error);
            throw new Error(API_ERRORS[response.status] || error.message || 'Failed to fetch weather data');
        }
        
        const data = await response.json();
        console.log('API Success:', data.name);
        
        // Get forecast data
        let forecastData = null;
        try {
            const forecastResponse = await fetch(
                `${API_CONFIG.BASE_URL}/forecast?q=${encodeURIComponent(city)}&units=${API_CONFIG.UNITS}&appid=${API_CONFIG.API_KEY}`
            );
            
            if (forecastResponse.ok) {
                const forecastJson = await forecastResponse.json();
                forecastData = forecastJson.list.slice(0, 8); // Next 24 hours
            }
        } catch (forecastError) {
            console.warn('Forecast fetch failed:', forecastError);
        }
        
        // Combine all data
        const completeData = {
            ...data,
            forecast: forecastData
        };
        
        // Cache the data
        WEATHER_CACHE.set(cacheKey, completeData);
        
        return completeData;
        
    } catch (error) {
        console.error('Error fetching current weather:', error);
        throw error;
    }
}

// Get Weather Forecast
async function getWeatherForecast(city) {
    try {
        const response = await fetch(
            `${API_CONFIG.BASE_URL}/forecast?q=${encodeURIComponent(city)}&units=${API_CONFIG.UNITS}&appid=${API_CONFIG.API_KEY}`
        );
        
        if (!response.ok) {
            throw new Error('Failed to fetch forecast data');
        }
        
        const data = await response.json();
        return data.list.slice(0, 8); // Return next 8 periods (24 hours)
        
    } catch (error) {
        console.error('Error fetching forecast:', error);
        return null;
    }
}

// Get Air Quality Data
async function getAirQuality(lat, lon) {
    try {
        const response = await fetch(
            `${API_CONFIG.BASE_URL}/air_pollution?lat=${lat}&lon=${lon}&appid=${API_CONFIG.API_KEY}`
        );
        
        if (!response.ok) {
            throw new Error('Failed to fetch air quality data');
        }
        
        const data = await response.json();
        return data.list[0];
        
    } catch (error) {
        console.error('Error fetching air quality:', error);
        return null;
    }
}

// Get Weather by Current Location
async function getWeatherByCoords(lat, lon) {
    try {
        console.log(`Fetching weather for coordinates: ${lat}, ${lon}`);
        
        const response = await fetch(
            `${API_CONFIG.BASE_URL}/weather?lat=${lat}&lon=${lon}&units=${API_CONFIG.UNITS}&appid=${API_CONFIG.API_KEY}`
        );
        
        if (!response.ok) {
            throw new Error('Failed to fetch weather by coordinates');
        }
        
        const data = await response.json();
        
        // Get forecast data
        let forecastData = null;
        try {
            const forecastResponse = await fetch(
                `${API_CONFIG.BASE_URL}/forecast?lat=${lat}&lon=${lon}&units=${API_CONFIG.UNITS}&appid=${API_CONFIG.API_KEY}`
            );
            
            if (forecastResponse.ok) {
                const forecastJson = await forecastResponse.json();
                forecastData = forecastJson.list.slice(0, 8);
            }
        } catch (forecastError) {
            console.warn('Forecast fetch failed:', forecastError);
        }
        
        return {
            ...data,
            forecast: forecastData
        };
        
    } catch (error) {
        console.error('Error fetching weather by coordinates:', error);
        throw error;
    }
}

// Get City Coordinates
async function getCityCoordinates(city) {
    try {
        const response = await fetch(
            `${API_CONFIG.GEO_URL}/direct?q=${encodeURIComponent(city)}&limit=1&appid=${API_CONFIG.API_KEY}`
        );
        
        if (!response.ok) {
            throw new Error('Failed to get city coordinates');
        }
        
        const data = await response.json();
        if (data.length === 0) {
            throw new Error('City not found');
        }
        
        return {
            lat: data[0].lat,
            lon: data[0].lon,
            name: data[0].name,
            country: data[0].country
        };
        
    } catch (error) {
        console.error('Error fetching coordinates:', error);
        throw error;
    }
}

// Get Weekly Forecast
async function getWeeklyForecast(city) {
    try {
        // Get 5-day forecast (OpenWeather provides 5 days, 3-hour intervals)
        const response = await fetch(
            `${API_CONFIG.BASE_URL}/forecast?q=${encodeURIComponent(city)}&units=${API_CONFIG.UNITS}&appid=${API_CONFIG.API_KEY}`
        );
        
        if (!response.ok) {
            throw new Error('Failed to fetch forecast data');
        }
        
        const data = await response.json();
        
        // Group by day
        const dailyData = {};
        data.list.forEach(item => {
            const date = new Date(item.dt * 1000);
            const dayKey = date.toDateString();
            
            if (!dailyData[dayKey]) {
                dailyData[dayKey] = {
                    temps: [],
                    conditions: [],
                    icons: [],
                    timestamp: item.dt
                };
            }
            
            dailyData[dayKey].temps.push(item.main.temp);
            dailyData[dayKey].conditions.push(item.weather[0].main);
            dailyData[dayKey].icons.push(item.weather[0].icon);
        });
        
        // Convert to array and get next 7 days
        const days = Object.keys(dailyData).slice(0, 7).map(dayKey => {
            const dayData = dailyData[dayKey];
            
            // Calculate average temp
            const avgTemp = dayData.temps.reduce((a, b) => a + b) / dayData.temps.length;
            
            // Find most common condition
            const conditionCount = {};
            dayData.conditions.forEach(cond => {
                conditionCount[cond] = (conditionCount[cond] || 0) + 1;
            });
            const mostCommonCondition = Object.keys(conditionCount).reduce((a, b) => 
                conditionCount[a] > conditionCount[b] ? a : b
            );
            
            // Find icon for the most common condition
            const iconIndex = dayData.conditions.indexOf(mostCommonCondition);
            const icon = dayData.icons[iconIndex] || '01d';
            
            return {
                dt: dayData.timestamp,
                temp: {
                    day: avgTemp,
                    min: Math.min(...dayData.temps),
                    max: Math.max(...dayData.temps)
                },
                weather: [{ 
                    main: mostCommonCondition,
                    icon: icon,
                    description: mostCommonCondition.toLowerCase()
                }]
            };
        });
        
        return days;
        
    } catch (error) {
        console.error('Error fetching weekly forecast:', error);
        return null;
    }
}

// Utility Functions
function formatTemperature(temp, unit = API_CONFIG.UNITS) {
    return `${Math.round(temp)}°${unit === 'metric' ? 'C' : 'F'}`;
}

function getWeatherIcon(conditionCode) {
    const icons = {
        // Clear
        '01d': 'fas fa-sun',
        '01n': 'fas fa-moon',
        
        // Few clouds
        '02d': 'fas fa-cloud-sun',
        '02n': 'fas fa-cloud-moon',
        
        // Scattered clouds
        '03d': 'fas fa-cloud',
        '03n': 'fas fa-cloud',
        
        // Broken clouds
        '04d': 'fas fa-cloud',
        '04n': 'fas fa-cloud',
        
        // Shower rain
        '09d': 'fas fa-cloud-rain',
        '09n': 'fas fa-cloud-rain',
        
        // Rain
        '10d': 'fas fa-cloud-sun-rain',
        '10n': 'fas fa-cloud-moon-rain',
        
        // Thunderstorm
        '11d': 'fas fa-bolt',
        '11n': 'fas fa-bolt',
        
        // Snow
        '13d': 'fas fa-snowflake',
        '13n': 'fas fa-snowflake',
        
        // Mist
        '50d': 'fas fa-smog',
        '50n': 'fas fa-smog'
    };
    
    return icons[conditionCode] || 'fas fa-question';
}

function getWindDirection(degrees) {
    const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const index = Math.round(degrees / 45) % 8;
    return directions[index];
}

function getAQICategory(aqi) {
    const categories = {
        1: { label: 'Good', color: '#2ecc71', description: 'Air quality is satisfactory' },
        2: { label: 'Fair', color: '#f1c40f', description: 'Air quality is acceptable' },
        3: { label: 'Moderate', color: '#e67e22', description: 'Sensitive groups should limit outdoor activity' },
        4: { label: 'Poor', color: '#e74c3c', description: 'Health effects for everyone' },
        5: { label: 'Very Poor', color: '#c0392b', description: 'Health warning of emergency conditions' }
    };
    return categories[aqi] || categories[1];
}

function formatTime(timestamp, timezone) {
    try {
        const date = new Date(timestamp * 1000);
        return date.toLocaleTimeString('en-US', { 
            hour: 'numeric', 
            minute: '2-digit',
            hour12: true 
        });
    } catch (error) {
        return '--:--';
    }
}

function formatDate(timestamp, timezone) {
    try {
        const date = new Date(timestamp * 1000);
        return date.toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric'
        });
    } catch (error) {
        return '--';
    }
}

// Export functions for use in other files
window.weatherAPI = {
    getCurrentWeather,
    getWeatherByCoords,
    getWeeklyForecast,
    getCityCoordinates,
    getWeatherForecast,
    formatTemperature,
    getWeatherIcon,
    getWindDirection,
    getAQICategory,
    formatTime,
    formatDate,
    API_CONFIG
};

console.log('Weather API loaded successfully with key:', API_CONFIG.API_KEY.substring(0, 8) + '...');