class FinancialVisualizer {
    constructor() {
        this.selectedCompany = null;
        this.currentFinancialData = null;
        this.charts = {};
        
        this.initializeEventListeners();
        this.populateYearOptions();
    }

    /**
     * 이벤트 리스너 초기화
     */
    initializeEventListeners() {
        const companySearch = document.getElementById('companySearch');
        const fetchDataBtn = document.getElementById('fetchDataBtn');
        const businessYear = document.getElementById('businessYear');
        const reportType = document.getElementById('reportType');

        // 회사 검색
        companySearch.addEventListener('input', this.debounce(this.searchCompanies.bind(this), 300));
        companySearch.addEventListener('focus', () => {
            if (companySearch.value) {
                this.searchCompanies();
            }
        });

        // 검색 결과 외부 클릭시 숨기기
        document.addEventListener('click', (e) => {
            if (!e.target.closest('#companySearch') && !e.target.closest('#searchResults')) {
                this.hideSearchResults();
            }
        });

        // 재무데이터 조회
        fetchDataBtn.addEventListener('click', this.fetchFinancialData.bind(this));

        // 조회 조건 변경시 버튼 활성화 상태 업데이트
        [businessYear, reportType].forEach(element => {
            element.addEventListener('change', this.updateFetchButtonState.bind(this));
        });

        // AI 분석 관련 이벤트
        this.initializeAIAnalysis();
    }

    /**
     * 연도 옵션 생성
     */
    populateYearOptions() {
        const yearSelect = document.getElementById('businessYear');
        const currentYear = new Date().getFullYear();
        
        for (let year = currentYear - 1; year >= 2015; year--) {
            const option = document.createElement('option');
            option.value = year;
            option.textContent = `${year}년`;
            yearSelect.appendChild(option);
        }
    }

    /**
     * 디바운스 함수
     */
    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    /**
     * 회사 검색
     */
    async searchCompanies() {
        const query = document.getElementById('companySearch').value.trim();
        const resultsContainer = document.getElementById('searchResults');

        if (query.length < 2) {
            this.hideSearchResults();
            return;
        }

        try {
            const response = await fetch(`/api/search-company?query=${encodeURIComponent(query)}`);
            const data = await response.json();

            if (data.success && data.companies.length > 0) {
                this.displaySearchResults(data.companies);
            } else {
                this.displayNoResults();
            }
        } catch (error) {
            console.error('회사 검색 오류:', error);
            this.hideSearchResults();
        }
    }

    /**
     * 검색 결과 표시
     */
    displaySearchResults(companies) {
        const resultsContainer = document.getElementById('searchResults');
        
        resultsContainer.innerHTML = companies.map((company, index) => `
            <div class="search-result-item dropdown-enter" data-company='${JSON.stringify(company)}' style="animation-delay: ${index * 50}ms">
                <div class="flex items-center space-x-3">
                    <div class="w-10 h-10 bg-gradient-to-r from-blue-500 to-purple-500 rounded-lg flex items-center justify-center flex-shrink-0">
                        <i class="fas fa-building text-white text-sm"></i>
                    </div>
                    <div class="flex-1 min-w-0">
                        <div class="font-semibold text-slate-800 truncate">${company.corp_name}</div>
                        <div class="text-sm text-slate-500 truncate">
                            ${company.corp_eng_name || ''} 
                            ${company.stock_code ? `<span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800 ml-2">종목: ${company.stock_code}</span>` : ''}
                        </div>
                    </div>
                    <div class="text-slate-400">
                        <i class="fas fa-chevron-right text-xs"></i>
                    </div>
                </div>
            </div>
        `).join('');

        // 클릭 이벤트 추가
        resultsContainer.querySelectorAll('.search-result-item').forEach(item => {
            item.addEventListener('click', () => {
                const companyData = JSON.parse(item.dataset.company);
                this.selectCompany(companyData);
            });
        });

        resultsContainer.classList.remove('hidden');
        
        // 애니메이션 효과
        setTimeout(() => {
            resultsContainer.querySelectorAll('.dropdown-enter').forEach(item => {
                item.classList.add('show');
            });
        }, 10);
    }

    /**
     * 검색 결과 없음 표시
     */
    displayNoResults() {
        const resultsContainer = document.getElementById('searchResults');
        resultsContainer.innerHTML = `
            <div class="search-result-item text-gray-500">
                검색 결과가 없습니다.
            </div>
        `;
        resultsContainer.classList.remove('hidden');
    }

    /**
     * 검색 결과 숨기기
     */
    hideSearchResults() {
        document.getElementById('searchResults').classList.add('hidden');
    }

    /**
     * 회사 선택
     */
    selectCompany(company) {
        this.selectedCompany = company;
        
        // 검색창에 회사명 표시
        document.getElementById('companySearch').value = company.corp_name;
        
        // 선택된 회사 정보 표시
        const selectedSection = document.getElementById('selectedCompany');
        const companyInfo = document.getElementById('companyInfo');
        
        companyInfo.innerHTML = `
            <strong>${company.corp_name}</strong><br>
            <span class="text-sm">
                회사코드: ${company.corp_code} 
                ${company.stock_code ? `| 종목코드: ${company.stock_code}` : ''}
                ${company.modify_date ? `| 수정일: ${company.modify_date}` : ''}
            </span>
        `;
        
        selectedSection.classList.remove('hidden');
        this.hideSearchResults();
        this.updateFetchButtonState();
    }

    /**
     * 조회 버튼 상태 업데이트
     */
    updateFetchButtonState() {
        const button = document.getElementById('fetchDataBtn');
        const businessYear = document.getElementById('businessYear').value;
        const reportType = document.getElementById('reportType').value;
        
        const canFetch = this.selectedCompany && businessYear && reportType;
        button.disabled = !canFetch;
    }

    /**
     * 재무데이터 조회
     */
    async fetchFinancialData() {
        if (!this.selectedCompany) return;

        const businessYear = document.getElementById('businessYear').value;
        const reportType = document.getElementById('reportType').value;

        this.showLoading();
        this.hideError();
        this.hideCharts();

        try {
            const params = new URLSearchParams({
                corp_code: this.selectedCompany.corp_code,
                bsns_year: businessYear,
                reprt_code: reportType
            });

            const response = await fetch(`/api/financial-data?${params}`);
            const data = await response.json();

            if (data.success) {
                this.currentFinancialData = data.data;
                this.displayFinancialData();
            } else {
                this.showError(data.error || '데이터를 가져올 수 없습니다.');
            }
        } catch (error) {
            console.error('재무데이터 조회 오류:', error);
            this.showError('서버 연결 오류가 발생했습니다.');
        } finally {
            this.hideLoading();
        }
    }

    /**
     * 로딩 상태 표시
     */
    showLoading() {
        document.getElementById('loadingSection').classList.remove('hidden');
    }

    /**
     * 로딩 상태 숨기기
     */
    hideLoading() {
        document.getElementById('loadingSection').classList.add('hidden');
    }

    /**
     * 에러 메시지 표시
     */
    showError(message) {
        const errorSection = document.getElementById('errorSection');
        const errorMessage = document.getElementById('errorMessage');
        
        errorMessage.textContent = message;
        errorSection.classList.remove('hidden');
    }

    /**
     * 에러 메시지 숨기기
     */
    hideError() {
        document.getElementById('errorSection').classList.add('hidden');
    }

    /**
     * 차트 섹션 숨기기
     */
    hideCharts() {
        document.getElementById('chartsSection').classList.add('hidden');
    }

    /**
     * 재무데이터 표시
     */
    displayFinancialData() {
        if (!this.currentFinancialData) return;

        this.createBalanceSheetCharts();
        this.createIncomeStatementCharts();
        this.createFinancialTable();
        
        // 애니메이션과 함께 차트 섹션 표시
        const chartsSection = document.getElementById('chartsSection');
        chartsSection.classList.remove('hidden');
        
        // 카드 진입 애니메이션
        setTimeout(() => {
            const cards = chartsSection.querySelectorAll('.glass-card');
            cards.forEach((card, index) => {
                card.classList.add('card-enter');
                setTimeout(() => {
                    card.classList.add('active');
                }, index * 100);
            });
        }, 50);
    }

    /**
     * 재무상태표 차트 생성
     */
    createBalanceSheetCharts() {
        const bs = this.currentFinancialData.balanceSheet;
        
        // 자산 구성 차트
        this.createAssetsPieChart(bs.current);
        
        // 부채 및 자본 차트
        this.createLiabilitiesPieChart(bs.current);
        
        // 연도별 추이 차트
        this.createBalanceSheetTrendChart(bs);
        
        // 박스 시각화 생성
        this.createBalanceSheetBoxVisualization(bs.current);
    }

    /**
     * 자산 구성 파이 차트
     */
    createAssetsPieChart(data) {
        const ctx = document.getElementById('assetsChart');
        
        if (this.charts.assets) {
            this.charts.assets.destroy();
        }

        const assetData = {
            '유동자산': data['유동자산'] || 0,
            '비유동자산': data['비유동자산'] || 0
        };

        this.charts.assets = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: Object.keys(assetData),
                datasets: [{
                    data: Object.values(assetData),
                    backgroundColor: [
                        'rgba(59, 130, 246, 0.8)',
                        'rgba(16, 185, 129, 0.8)'
                    ],
                    borderWidth: 3,
                    borderColor: '#fff',
                    hoverBackgroundColor: [
                        'rgba(59, 130, 246, 1)',
                        'rgba(16, 185, 129, 1)'
                    ],
                    hoverBorderWidth: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '65%',
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            padding: 15,
                            usePointStyle: true,
                            pointStyle: 'circle',
                            font: {
                                size: 12,
                                weight: '500'
                            }
                        }
                    },
                    tooltip: {
                        backgroundColor: 'rgba(0, 0, 0, 0.9)',
                        titleColor: '#fff',
                        bodyColor: '#fff',
                        borderColor: 'rgba(255, 255, 255, 0.1)',
                        borderWidth: 1,
                        cornerRadius: 8,
                        callbacks: {
                            label: (context) => {
                                const value = this.formatNumber(context.parsed);
                                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                const percentage = ((context.parsed / total) * 100).toFixed(1);
                                return `${context.label}: ${value}원 (${percentage}%)`;
                            }
                        }
                    }
                },
                animation: {
                    animateRotate: true,
                    animateScale: true,
                    duration: 1500,
                    easing: 'easeOutCubic'
                }
            }
        });
    }

    /**
     * 부채 및 자본 파이 차트
     */
    createLiabilitiesPieChart(data) {
        const ctx = document.getElementById('liabilitiesChart');
        
        if (this.charts.liabilities) {
            this.charts.liabilities.destroy();
        }

        const liabilityData = {
            '부채총계': data['부채총계'] || 0,
            '자본총계': data['자본총계'] || 0
        };

        this.charts.liabilities = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: Object.keys(liabilityData),
                datasets: [{
                    data: Object.values(liabilityData),
                    backgroundColor: [
                        'rgba(239, 68, 68, 0.8)',
                        'rgba(139, 92, 246, 0.8)'
                    ],
                    borderWidth: 3,
                    borderColor: '#fff',
                    hoverBackgroundColor: [
                        'rgba(239, 68, 68, 1)',
                        'rgba(139, 92, 246, 1)'
                    ],
                    hoverBorderWidth: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '65%',
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            padding: 15,
                            usePointStyle: true,
                            pointStyle: 'circle',
                            font: {
                                size: 12,
                                weight: '500'
                            }
                        }
                    },
                    tooltip: {
                        backgroundColor: 'rgba(0, 0, 0, 0.9)',
                        titleColor: '#fff',
                        bodyColor: '#fff',
                        borderColor: 'rgba(255, 255, 255, 0.1)',
                        borderWidth: 1,
                        cornerRadius: 8,
                        callbacks: {
                            label: (context) => {
                                const value = this.formatNumber(context.parsed);
                                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                const percentage = ((context.parsed / total) * 100).toFixed(1);
                                return `${context.label}: ${value}원 (${percentage}%)`;
                            }
                        }
                    }
                },
                animation: {
                    animateRotate: true,
                    animateScale: true,
                    duration: 1500,
                    easing: 'easeOutCubic'
                }
            }
        });
    }

    /**
     * 재무상태표 박스 시각화 생성
     */
    createBalanceSheetBoxVisualization(data) {
        const container = document.getElementById('balanceSheetBoxChart');
        
        // 주요 재무 데이터 추출
        const assets = data['자산총계'] || 0;
        const liabilities = data['부채총계'] || 0;
        const equity = data['자본총계'] || 0;
        const total = liabilities + equity;
        
        // 퍼센트 계산
        const liabilitiesPercent = total > 0 ? ((liabilities / total) * 100).toFixed(1) : 0;
        const equityPercent = total > 0 ? ((equity / total) * 100).toFixed(1) : 0;
        
        // 고정 높이 설정 (완전 대칭)
        const totalHeight = 350;
        
        // 부채와 자본의 높이를 비율에 따라 계산 (최소 높이 보장)
        const minBoxHeight = 80; // 최소 박스 높이
        let liabilitiesHeight, equityHeight;
        
        if (total > 0) {
            liabilitiesHeight = Math.max(minBoxHeight, (liabilities / total) * totalHeight);
            equityHeight = Math.max(minBoxHeight, (equity / total) * totalHeight);
            
            // 전체 높이가 totalHeight를 초과하지 않도록 조정
            const currentTotal = liabilitiesHeight + equityHeight;
            if (currentTotal > totalHeight) {
                const ratio = totalHeight / currentTotal;
                liabilitiesHeight = Math.max(minBoxHeight, liabilitiesHeight * ratio);
                equityHeight = Math.max(minBoxHeight, equityHeight * ratio);
            }
        } else {
            liabilitiesHeight = totalHeight / 2;
            equityHeight = totalHeight / 2;
        }
        
        // HTML 생성
        container.innerHTML = `
            <div class="balance-sheet-box-container">
                <!-- 좌측: 자산 -->
                <div class="balance-sheet-side">
                    <div class="balance-sheet-title">자산 (Assets)</div>
                    <div class="balance-sheet-box assets-box" style="height: ${totalHeight}px; min-height: ${totalHeight}px;" data-box-height="${totalHeight}">
                        <div class="box-label">자산총계</div>
                        <div class="box-amount">
                            <div class="box-amount-main">${this.formatAmount(assets)}</div>
                            <div class="box-amount-sub">100%</div>
                        </div>
                    </div>
                </div>
                
                <!-- 우측: 부채 + 자본 -->
                <div class="balance-sheet-side">
                    <div class="balance-sheet-title">부채 + 자본</div>
                    <div class="liabilities-section" style="height: ${totalHeight}px;">
                        <div class="balance-sheet-box liabilities-box" style="height: ${liabilitiesHeight}px; min-height: ${minBoxHeight}px; flex-shrink: 0;" data-box-height="${liabilitiesHeight}">
                            <div class="box-label">부채</div>
                            <div class="box-amount">
                                <div class="box-amount-main">${this.formatAmount(liabilities)}</div>
                                <div class="box-amount-sub">${liabilitiesPercent}%</div>
                            </div>
                        </div>
                        
                        <div class="balance-sheet-box equity-box" style="height: ${equityHeight}px; min-height: ${minBoxHeight}px; flex-shrink: 0;" data-box-height="${equityHeight}">
                            <div class="box-label">자본</div>
                            <div class="box-amount">
                                <div class="box-amount-main">${this.formatAmount(equity)}</div>
                                <div class="box-amount-sub">${equityPercent}%</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- 등식 검증 표시 -->
            <div class="mt-6 p-4 bg-gradient-to-r from-blue-50 to-purple-50 rounded-xl border border-blue-200">
                <div class="text-center">
                    <div class="text-sm text-slate-600 mb-2">재무상태표 기본 등식 검증</div>
                    <div class="text-lg font-semibold">
                        ${this.formatAmount(assets)} = ${this.formatAmount(liabilities)} + ${this.formatAmount(equity)}
                    </div>
                    <div class="text-sm mt-2 ${Math.abs(assets - (liabilities + equity)) < 1000 ? 'text-green-600' : 'text-red-600'}">
                        ${Math.abs(assets - (liabilities + equity)) < 1000 ? '✅ 등식이 일치합니다' : '⚠️ 등식에 차이가 있습니다'}
                    </div>
                </div>
            </div>
        `;
        
        // 박스 크기에 따른 폰트 크기 조정
        this.adjustFontSizeByBoxHeight();
    }

    /**
     * 박스 높이에 따른 폰트 크기 자동 조정
     */
    adjustFontSizeByBoxHeight() {
        const boxes = document.querySelectorAll('.balance-sheet-box[data-box-height]');
        
        boxes.forEach(box => {
            const height = parseInt(box.getAttribute('data-box-height'));
            const label = box.querySelector('.box-label');
            const mainAmount = box.querySelector('.box-amount-main');
            const subAmount = box.querySelector('.box-amount-sub');
            
            // 높이에 따른 폰트 크기 계산 (80px ~ 350px 범위)
            let labelSize, mainSize, subSize;
            
            if (height >= 200) {
                // 큰 박스 (200px 이상)
                labelSize = '1rem';
                mainSize = '1.5rem';
                subSize = '1rem';
            } else if (height >= 150) {
                // 중간 박스 (150px ~ 200px)
                labelSize = '0.9rem';
                mainSize = '1.3rem';
                subSize = '0.9rem';
            } else if (height >= 120) {
                // 작은 박스 (120px ~ 150px)
                labelSize = '0.8rem';
                mainSize = '1.1rem';
                subSize = '0.8rem';
            } else {
                // 매우 작은 박스 (120px 미만)
                labelSize = '0.7rem';
                mainSize = '0.9rem';
                subSize = '0.7rem';
            }
            
            // 폰트 크기 적용
            if (label) label.style.fontSize = labelSize;
            if (mainAmount) mainAmount.style.fontSize = mainSize;
            if (subAmount) subAmount.style.fontSize = subSize;
            
            // 매우 작은 박스의 경우 패딩도 조정
            if (height < 120) {
                box.style.padding = '0.5rem';
            } else if (height < 150) {
                box.style.padding = '1rem';
            }
        });
    }

    /**
     * 재무상태표 추이 차트
     */
    createBalanceSheetTrendChart(bs) {
        const ctx = document.getElementById('balanceSheetTrendChart');
        
        if (this.charts.bsTrend) {
            this.charts.bsTrend.destroy();
        }

        const periods = ['전전기', '전기', '당기'];
        const datasets = [
            {
                label: '자산총계',
                data: [
                    bs.beforePrevious['자산총계'] || 0,
                    bs.previous['자산총계'] || 0,
                    bs.current['자산총계'] || 0
                ],
                borderColor: '#3B82F6',
                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                tension: 0.4
            },
            {
                label: '부채총계',
                data: [
                    bs.beforePrevious['부채총계'] || 0,
                    bs.previous['부채총계'] || 0,
                    bs.current['부채총계'] || 0
                ],
                borderColor: '#EF4444',
                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                tension: 0.4
            },
            {
                label: '자본총계',
                data: [
                    bs.beforePrevious['자본총계'] || 0,
                    bs.previous['자본총계'] || 0,
                    bs.current['자본총계'] || 0
                ],
                borderColor: '#8B5CF6',
                backgroundColor: 'rgba(139, 92, 246, 0.1)',
                tension: 0.4
            }
        ];

        this.charts.bsTrend = new Chart(ctx, {
            type: 'line',
            data: {
                labels: periods,
                datasets: datasets
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    mode: 'index',
                    intersect: false
                },
                scales: {
                    x: {
                        grid: {
                            color: 'rgba(148, 163, 184, 0.1)',
                            borderColor: 'rgba(148, 163, 184, 0.2)'
                        },
                        ticks: {
                            font: {
                                size: 11,
                                weight: '500'
                            }
                        }
                    },
                    y: {
                        beginAtZero: true,
                        grid: {
                            color: 'rgba(148, 163, 184, 0.1)',
                            borderColor: 'rgba(148, 163, 184, 0.2)'
                        },
                        ticks: {
                            callback: (value) => this.formatNumber(value, true),
                            font: {
                                size: 11,
                                weight: '500'
                            }
                        }
                    }
                },
                plugins: {
                    legend: {
                        position: 'top',
                        labels: {
                            usePointStyle: true,
                            pointStyle: 'circle',
                            padding: 20,
                            font: {
                                size: 12,
                                weight: '500'
                            }
                        }
                    },
                    tooltip: {
                        backgroundColor: 'rgba(0, 0, 0, 0.9)',
                        titleColor: '#fff',
                        bodyColor: '#fff',
                        borderColor: 'rgba(255, 255, 255, 0.1)',
                        borderWidth: 1,
                        cornerRadius: 8,
                        callbacks: {
                            label: (context) => {
                                const value = this.formatNumber(context.parsed.y);
                                return `${context.dataset.label}: ${value}원`;
                            }
                        }
                    }
                },
                animation: {
                    duration: 1500,
                    easing: 'easeOutCubic'
                }
            }
        });
    }

    /**
     * 손익계산서 차트 생성
     */
    createIncomeStatementCharts() {
        const is = this.currentFinancialData.incomeStatement;
        
        this.createProfitabilityChart(is.current);
        this.createRevenueChart(is);
    }

    /**
     * 수익성 지표 차트
     */
    createProfitabilityChart(data) {
        const ctx = document.getElementById('profitabilityChart');
        
        if (this.charts.profitability) {
            this.charts.profitability.destroy();
        }

        const profitData = {
            '매출액': data['매출액'] || 0,
            '영업이익': data['영업이익'] || 0,
            '당기순이익': data['당기순이익'] || data['당기순이익(손실)'] || 0
        };

        this.charts.profitability = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: Object.keys(profitData),
                datasets: [{
                    data: Object.values(profitData),
                    backgroundColor: [
                        'rgba(59, 130, 246, 0.8)',
                        'rgba(16, 185, 129, 0.8)',
                        'rgba(245, 158, 11, 0.8)'
                    ],
                    borderColor: [
                        'rgba(59, 130, 246, 1)',
                        'rgba(16, 185, 129, 1)',
                        'rgba(245, 158, 11, 1)'
                    ],
                    borderWidth: 2,
                    borderRadius: 8,
                    borderSkipped: false,
                    hoverBackgroundColor: [
                        'rgba(59, 130, 246, 1)',
                        'rgba(16, 185, 129, 1)',
                        'rgba(245, 158, 11, 1)'
                    ]
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        backgroundColor: 'rgba(0, 0, 0, 0.9)',
                        titleColor: '#fff',
                        bodyColor: '#fff',
                        borderColor: 'rgba(255, 255, 255, 0.1)',
                        borderWidth: 1,
                        cornerRadius: 8,
                        callbacks: {
                            label: (context) => {
                                const value = this.formatNumber(context.parsed.y);
                                return `${context.label}: ${value}원`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: {
                            display: false
                        },
                        ticks: {
                            font: {
                                size: 11,
                                weight: '500'
                            }
                        }
                    },
                    y: {
                        beginAtZero: true,
                        grid: {
                            color: 'rgba(148, 163, 184, 0.1)',
                            borderColor: 'rgba(148, 163, 184, 0.2)'
                        },
                        ticks: {
                            callback: (value) => this.formatNumber(value, true),
                            font: {
                                size: 11,
                                weight: '500'
                            }
                        }
                    }
                },
                animation: {
                    duration: 1500,
                    easing: 'easeOutCubic'
                }
            }
        });
    }

    /**
     * 매출 및 이익 추이 차트
     */
    createRevenueChart(is) {
        const ctx = document.getElementById('revenueChart');
        
        if (this.charts.revenue) {
            this.charts.revenue.destroy();
        }

        const periods = ['전전기', '전기', '당기'];
        const datasets = [
            {
                label: '매출액',
                data: [
                    is.beforePrevious['매출액'] || 0,
                    is.previous['매출액'] || 0,
                    is.current['매출액'] || 0
                ],
                borderColor: '#3B82F6',
                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                tension: 0.4
            },
            {
                label: '영업이익',
                data: [
                    is.beforePrevious['영업이익'] || 0,
                    is.previous['영업이익'] || 0,
                    is.current['영업이익'] || 0
                ],
                borderColor: '#10B981',
                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                tension: 0.4
            },
            {
                label: '당기순이익',
                data: [
                    is.beforePrevious['당기순이익'] || is.beforePrevious['당기순이익(손실)'] || 0,
                    is.previous['당기순이익'] || is.previous['당기순이익(손실)'] || 0,
                    is.current['당기순이익'] || is.current['당기순이익(손실)'] || 0
                ],
                borderColor: '#F59E0B',
                backgroundColor: 'rgba(245, 158, 11, 0.1)',
                tension: 0.4
            }
        ];

        this.charts.revenue = new Chart(ctx, {
            type: 'line',
            data: {
                labels: periods,
                datasets: datasets
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: (value) => this.formatNumber(value, true)
                        }
                    }
                },
                plugins: {
                    legend: {
                        position: 'top'
                    },
                    tooltip: {
                        callbacks: {
                            label: (context) => {
                                const value = this.formatNumber(context.parsed.y);
                                return `${context.dataset.label}: ${value}원`;
                            }
                        }
                    }
                }
            }
        });
    }

    /**
     * 재무지표 테이블 생성
     */
    createFinancialTable() {
        const tableBody = document.getElementById('financialTableBody');
        const bs = this.currentFinancialData.balanceSheet;
        const is = this.currentFinancialData.incomeStatement;

        // 주요 계정과목들
        const accounts = [
            { name: '자산총계', category: 'bs' },
            { name: '부채총계', category: 'bs' },
            { name: '자본총계', category: 'bs' },
            { name: '매출액', category: 'is' },
            { name: '영업이익', category: 'is' },
            { name: '당기순이익', category: 'is' }
        ];

        tableBody.innerHTML = '';

        accounts.forEach(account => {
            const data = account.category === 'bs' ? bs : is;
            const current = data.current[account.name] || data.current['당기순이익(손실)'] || 0;
            const previous = data.previous[account.name] || data.previous['당기순이익(손실)'] || 0;
            const beforePrevious = data.beforePrevious[account.name] || data.beforePrevious['당기순이익(손실)'] || 0;
            
            // 증감률 계산
            const changeRate = previous !== 0 ? ((current - previous) / previous * 100) : 0;
            const changeClass = changeRate >= 0 ? 'number-positive' : 'number-negative';
            const changeSign = changeRate >= 0 ? '+' : '';

            const row = document.createElement('tr');
            row.className = 'border-b border-gray-200 hover:bg-gray-50';
            row.innerHTML = `
                <td class="px-4 py-3 font-medium">${account.name}</td>
                <td class="px-4 py-3 text-right">${this.formatNumber(current)}</td>
                <td class="px-4 py-3 text-right">${this.formatNumber(previous)}</td>
                <td class="px-4 py-3 text-right">${this.formatNumber(beforePrevious)}</td>
                <td class="px-4 py-3 text-right ${changeClass}">${changeSign}${changeRate.toFixed(1)}%</td>
            `;
            
            tableBody.appendChild(row);
        });
    }

    /**
     * 숫자 포맷팅 (억원 단위)
     */
    formatNumber(num, short = false) {
        if (!num || num === 0) return '0';
        
        const absNum = Math.abs(num);
        
        if (short) {
            if (absNum >= 1000000000000) {
                return (num / 1000000000000).toFixed(0) + '조';
            } else if (absNum >= 100000000) {
                return (num / 100000000).toFixed(0) + '억';
            } else {
                return (num / 100000000).toFixed(1) + '억';
            }
        } else {
            if (absNum >= 100000000) {
                return (num / 100000000).toLocaleString() + '억';
            } else {
                return num.toLocaleString();
            }
        }
    }

    /**
     * AI 분석 기능 초기화
     */
    initializeAIAnalysis() {
        const aiAnalysisBtn = document.getElementById('aiAnalysisBtn');
        const startAnalysisBtn = document.getElementById('startAnalysisBtn');
        const analysisTypeBtns = document.querySelectorAll('.analysis-type-btn');

        // AI 분석 섹션 토글
        aiAnalysisBtn?.addEventListener('click', () => {
            this.toggleAIAnalysisSection();
        });

        // 분석 시작 버튼
        startAnalysisBtn?.addEventListener('click', () => {
            this.startAIAnalysis();
        });

        // 분석 타입 선택
        analysisTypeBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                analysisTypeBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });
    }

    /**
     * AI 분석 섹션 토글
     */
    toggleAIAnalysisSection() {
        const section = document.getElementById('aiAnalysisSection');
        
        if (!this.currentFinancialData) {
            alert('먼저 재무데이터를 조회해주세요.');
            return;
        }

        if (section.classList.contains('hidden')) {
            section.classList.remove('hidden');
            section.scrollIntoView({ behavior: 'smooth', block: 'start' });
            
            // 애니메이션 효과
            setTimeout(() => {
                section.classList.add('animate-fade-in-scale');
            }, 100);
        } else {
            section.classList.add('hidden');
        }
    }

    /**
     * AI 분석 시작
     */
    async startAIAnalysis() {
        if (!this.selectedCompany || !this.currentFinancialData) {
            this.showAIError('회사와 재무데이터를 먼저 선택해주세요.');
            return;
        }

        const selectedType = document.querySelector('.analysis-type-btn.active')?.dataset.type || 'comprehensive';
        
        this.showAILoading();
        this.hideAIError();
        this.hideAIResult();

        try {
            const response = await fetch('/api/ai-analysis', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    companyName: this.selectedCompany.corp_name,
                    financialData: this.currentFinancialData,
                    analysisType: selectedType
                })
            });

            const data = await response.json();

            if (data.success) {
                this.showAIResult(data);
            } else {
                this.showAIError(data.error || 'AI 분석 중 오류가 발생했습니다.');
            }
        } catch (error) {
            console.error('AI 분석 오류:', error);
            this.showAIError('서버 연결 오류가 발생했습니다.');
        } finally {
            this.hideAILoading();
        }
    }

    /**
     * AI 로딩 상태 표시
     */
    showAILoading() {
        document.getElementById('aiLoadingState').classList.remove('hidden');
    }

    /**
     * AI 로딩 상태 숨기기
     */
    hideAILoading() {
        document.getElementById('aiLoadingState').classList.add('hidden');
    }

    /**
     * AI 분석 결과 표시
     */
    showAIResult(data) {
        const resultSection = document.getElementById('aiAnalysisResult');
        const contentDiv = document.getElementById('analysisContent');
        const timestampSpan = document.getElementById('analysisTimestamp');

        // 마크다운 형식의 텍스트를 HTML로 변환
        const formattedContent = this.formatAnalysisContent(data.analysis);
        contentDiv.innerHTML = formattedContent;

        // 타임스탬프 설정
        const timestamp = new Date(data.timestamp).toLocaleString('ko-KR');
        timestampSpan.textContent = timestamp;

        resultSection.classList.remove('hidden');
        resultSection.classList.add('analysis-result-enter');
        
        // 결과로 스크롤
        setTimeout(() => {
            resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 300);
    }

    /**
     * AI 분석 결과 숨기기
     */
    hideAIResult() {
        document.getElementById('aiAnalysisResult').classList.add('hidden');
    }

    /**
     * AI 오류 메시지 표시
     */
    showAIError(message) {
        const errorSection = document.getElementById('aiErrorMessage');
        const errorText = document.getElementById('aiErrorText');
        
        errorText.textContent = message;
        errorSection.classList.remove('hidden');
    }

    /**
     * AI 오류 메시지 숨기기
     */
    hideAIError() {
        document.getElementById('aiErrorMessage').classList.add('hidden');
    }

    /**
     * 분석 내용 포맷팅
     */
    formatAnalysisContent(content) {
        // 기본 마크다운 형식을 HTML로 변환
        let formatted = content
            // 볼드 텍스트 변환
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            // 제목 변환 (### -> h3, ## -> h2, # -> h1)
            .replace(/^### (.*$)/gm, '<h3>$1</h3>')
            .replace(/^## (.*$)/gm, '<h2>$1</h2>')
            .replace(/^# (.*$)/gm, '<h1>$1</h1>')
            // 리스트 항목 변환
            .replace(/^\* (.*$)/gm, '<li>$1</li>')
            .replace(/^- (.*$)/gm, '<li>$1</li>')
            .replace(/^\d+\. (.*$)/gm, '<li>$1</li>')
            // 줄바꿈 변환
            .replace(/\n\n/g, '</p><p>')
            .replace(/\n/g, '<br>');

        // 리스트 그룹핑
        formatted = formatted
            .replace(/(<li>.*?<\/li>)/gs, (match) => {
                const items = match.match(/<li>.*?<\/li>/g);
                return items ? '<ul>' + items.join('') + '</ul>' : match;
            });

        // 단락 감싸기
        if (!formatted.startsWith('<h') && !formatted.startsWith('<ul')) {
            formatted = '<p>' + formatted + '</p>';
        }

        return formatted;
    }

    /**
     * 금액 포맷팅 (간단한 형태)
     */
    formatAmount(num) {
        if (!num || num === 0) return '0';
        
        const absNum = Math.abs(num);
        
        if (absNum >= 1000000000000) {
            return (num / 1000000000000).toFixed(1) + '조';
        } else if (absNum >= 100000000) {
            return (num / 100000000).toFixed(1) + '억';
        } else {
            return (num / 100000000).toFixed(2) + '억';
        }
    }

    /**
     * 금액을 원 단위로 포맷팅
     */
    formatAmountInWon(num) {
        if (!num || num === 0) return '0원';
        return num.toLocaleString() + '원';
    }
}

// 애플리케이션 초기화
document.addEventListener('DOMContentLoaded', () => {
    new FinancialVisualizer();
});
