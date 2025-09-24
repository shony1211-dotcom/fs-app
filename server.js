const express = require('express');
const cors = require('cors');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const https = require('https');
const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

// SSL 인증서 검증 비활성화 (Open Dart API SSL 문제 해결)
process.env["NODE_TLS_REJECT_UNAUTHORIZED"] = 0;

// Axios용 HTTPS 에이전트 생성 (SSL 검증 비활성화)
const httpsAgent = new https.Agent({
    rejectUnauthorized: false
});

// Gemini AI 초기화
let genAI = null;
if (process.env.GEMINI_API_KEY) {
    genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
}

const app = express();
const PORT = process.env.PORT || 3000;

// 미들웨어 설정
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// 회사 코드 데이터 로드 (비동기로 최적화)
let corpCodes = [];
let isDataLoaded = false;

// 서버 시작 후 비동기로 데이터 로드
function loadCorpCodes() {
    console.log('📂 회사 코드 데이터 로드 시작...');
    try {
        const corpCodesData = fs.readFileSync('corpCodes.json', 'utf8');
        corpCodes = JSON.parse(corpCodesData);
        isDataLoaded = true;
        console.log(`✅ 회사 코드 데이터 로드 완료: ${corpCodes.length}개 회사`);
    } catch (error) {
        console.error('❌ corpCodes.json 파일을 찾을 수 없습니다. 파일을 업로드해주세요.');
        isDataLoaded = false;
    }
}

// 서버 시작 후 데이터 로드를 비동기로 실행
setTimeout(loadCorpCodes, 100);

/**
 * 회사명으로 회사 코드 검색 API
 */
app.get('/api/search-company', (req, res) => {
    const { query } = req.query;
    
    if (!query) {
        return res.status(400).json({ error: '검색어를 입력해주세요.' });
    }
    
    // 데이터 로딩 확인
    if (!isDataLoaded) {
        return res.status(503).json({ 
            error: '회사 데이터를 로드 중입니다. 잠시 후 다시 시도해주세요.',
            loading: true 
        });
    }

    try {
        // 검색어 정규화 (대소문자 구분 없애고, 띄어쓰기 제거)
        const normalizeText = (text) => {
            return text.toLowerCase().replace(/\s+/g, '');
        };
        
        const normalizedQuery = normalizeText(query);
        
        // 회사명으로 검색 (유연한 검색)
        const results = corpCodes.filter(company => {
            const normalizedCorpName = normalizeText(company.corp_name);
            const normalizedEngName = company.corp_eng_name ? normalizeText(company.corp_eng_name) : '';
            
            return normalizedCorpName.includes(normalizedQuery) || 
                   normalizedEngName.includes(normalizedQuery);
        }).slice(0, 20); // 최대 20개만 반환

        res.json({
            success: true,
            count: results.length,
            companies: results
        });
    } catch (error) {
        console.error('회사 검색 오류:', error);
        res.status(500).json({ error: '회사 검색 중 오류가 발생했습니다.' });
    }
});

/**
 * Open Dart API에서 재무정보 가져오기
 */
app.get('/api/financial-data', async (req, res) => {
    const { corp_code, bsns_year, reprt_code } = req.query;
    
    if (!corp_code || !bsns_year || !reprt_code) {
        return res.status(400).json({ 
            error: '회사코드(corp_code), 사업연도(bsns_year), 보고서코드(reprt_code)가 필요합니다.' 
        });
    }

    const apiKey = process.env.OPEN_DART_API_KEY;
    if (!apiKey) {
        return res.status(500).json({ error: 'API 키가 설정되지 않았습니다.' });
    }

    try {
        const apiUrl = 'https://opendart.fss.or.kr/api/fnlttSinglAcnt.json';
        const params = {
            crtfc_key: apiKey,
            corp_code: corp_code,
            bsns_year: bsns_year,
            reprt_code: reprt_code
        };

        console.log(`📊 재무데이터 요청: ${corp_code}, ${bsns_year}, ${reprt_code}`);

        const response = await axios.get(apiUrl, { 
            params,
            timeout: 10000, // 10초 타임아웃
            httpsAgent: httpsAgent // SSL 검증 비활성화된 에이전트 사용
        });

        if (response.data.status !== '000') {
            return res.status(400).json({ 
                error: `Open Dart API 오류: ${response.data.message}`,
                code: response.data.status
            });
        }

        // 데이터 구조화
        const financialData = processFinancialData(response.data.list);

        res.json({
            success: true,
            corp_code,
            bsns_year,
            reprt_code,
            data: financialData
        });

    } catch (error) {
        console.error('재무데이터 조회 오류:', error);
        
        if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
            res.status(503).json({ error: 'Open Dart API 서버에 접근할 수 없습니다.' });
        } else if (error.code === 'ECONNABORTED') {
            res.status(408).json({ error: '요청 시간이 초과되었습니다.' });
        } else {
            res.status(500).json({ error: '재무데이터 조회 중 오류가 발생했습니다.' });
        }
    }
});

/**
 * 재무데이터 구조화 함수
 */
function processFinancialData(rawData) {
    const result = {
        balanceSheet: { // 재무상태표
            current: {},
            previous: {},
            beforePrevious: {}
        },
        incomeStatement: { // 손익계산서
            current: {},
            previous: {},
            beforePrevious: {}
        },
        metadata: {
            currency: 'KRW',
            fs_div: {},
            periods: {}
        }
    };

    rawData.forEach(item => {
        const isBalanceSheet = item.sj_div === 'BS';
        const isIncomeStatement = item.sj_div === 'IS';
        
        if (!isBalanceSheet && !isIncomeStatement) return;

        const category = isBalanceSheet ? 'balanceSheet' : 'incomeStatement';
        const accountName = item.account_nm;

        // 금액을 숫자로 변환 (콤마 제거)
        const currentAmount = parseFloat(item.thstrm_amount?.replace(/,/g, '') || 0);
        const previousAmount = parseFloat(item.frmtrm_amount?.replace(/,/g, '') || 0);
        const beforePreviousAmount = parseFloat(item.bfefrmtrm_amount?.replace(/,/g, '') || 0);

        result[category].current[accountName] = currentAmount;
        result[category].previous[accountName] = previousAmount;
        result[category].beforePrevious[accountName] = beforePreviousAmount;

        // 메타데이터 수집
        if (!result.metadata.periods.current) {
            result.metadata.periods.current = item.thstrm_nm;
            result.metadata.periods.previous = item.frmtrm_nm;
            result.metadata.periods.beforePrevious = item.bfefrmtrm_nm;
        }

        result.metadata.fs_div[item.fs_div] = item.fs_nm;
    });

    return result;
}

/**
 * AI 재무분석 API
 */
app.post('/api/ai-analysis', async (req, res) => {
    if (!genAI) {
        return res.status(500).json({ 
            error: 'Gemini API 키가 설정되지 않았습니다. .env 파일에 GEMINI_API_KEY를 추가해주세요.' 
        });
    }

    const { companyName, financialData, analysisType = 'comprehensive' } = req.body;

    if (!companyName || !financialData) {
        return res.status(400).json({ 
            error: '회사명과 재무데이터가 필요합니다.' 
        });
    }

    try {
        console.log(`🤖 AI 재무분석 요청: ${companyName} (${analysisType})`);

        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

        // 재무데이터를 텍스트로 변환
        const financialSummary = generateFinancialSummary(financialData);

        // 분석 타입에 따른 프롬프트 생성
        const prompt = generateAnalysisPrompt(companyName, financialSummary, analysisType);

        const result = await model.generateContent(prompt);
        const analysis = result.response.text();

        res.json({
            success: true,
            companyName,
            analysisType,
            analysis: analysis,
            timestamp: new Date().toISOString()
        });

        console.log(`✅ AI 재무분석 완료: ${companyName}`);

    } catch (error) {
        console.error('AI 재무분석 오류:', error);
        
        let errorMessage = 'AI 재무분석 중 오류가 발생했습니다.';
        if (error.message?.includes('API key')) {
            errorMessage = 'Gemini API 키가 유효하지 않습니다.';
        } else if (error.message?.includes('quota')) {
            errorMessage = 'API 사용량 한도를 초과했습니다.';
        }

        res.status(500).json({ error: errorMessage });
    }
});

/**
 * 재무데이터 요약 생성
 */
function generateFinancialSummary(data) {
    const { balanceSheet, incomeStatement, metadata } = data;
    
    let summary = `재무제표 데이터 (${metadata.periods.current || '당기'}):\n\n`;
    
    // 재무상태표 요약
    summary += "【재무상태표】\n";
    if (balanceSheet.current) {
        summary += `- 자산총계: ${formatAmount(balanceSheet.current['자산총계'] || 0)}원\n`;
        summary += `- 부채총계: ${formatAmount(balanceSheet.current['부채총계'] || 0)}원\n`;
        summary += `- 자본총계: ${formatAmount(balanceSheet.current['자본총계'] || 0)}원\n`;
        summary += `- 유동자산: ${formatAmount(balanceSheet.current['유동자산'] || 0)}원\n`;
        summary += `- 비유동자산: ${formatAmount(balanceSheet.current['비유동자산'] || 0)}원\n`;
    }
    
    // 손익계산서 요약
    summary += "\n【손익계산서】\n";
    if (incomeStatement.current) {
        summary += `- 매출액: ${formatAmount(incomeStatement.current['매출액'] || 0)}원\n`;
        summary += `- 영업이익: ${formatAmount(incomeStatement.current['영업이익'] || 0)}원\n`;
        summary += `- 당기순이익: ${formatAmount(incomeStatement.current['당기순이익'] || incomeStatement.current['당기순이익(손실)'] || 0)}원\n`;
    }
    
    // 전년 비교
    if (balanceSheet.previous && incomeStatement.previous) {
        summary += "\n【전년 대비 변화】\n";
        const assetChange = calculateChangeRate(balanceSheet.current['자산총계'], balanceSheet.previous['자산총계']);
        const revenueChange = calculateChangeRate(incomeStatement.current['매출액'], incomeStatement.previous['매출액']);
        const profitChange = calculateChangeRate(
            incomeStatement.current['당기순이익'] || incomeStatement.current['당기순이익(손실)'],
            incomeStatement.previous['당기순이익'] || incomeStatement.previous['당기순이익(손실)']
        );
        
        summary += `- 자산총계 증감률: ${assetChange}%\n`;
        summary += `- 매출액 증감률: ${revenueChange}%\n`;
        summary += `- 당기순이익 증감률: ${profitChange}%\n`;
    }
    
    return summary;
}

/**
 * 분석 프롬프트 생성
 */
function generateAnalysisPrompt(companyName, financialSummary, analysisType) {
    let prompt = `당신은 전문 재무 분석가입니다. 다음 ${companyName}의 재무데이터를 분석해주세요.\n\n`;
    prompt += financialSummary + "\n\n";
    
    switch (analysisType) {
        case 'strength':
            prompt += "이 회사의 재무적 강점과 긍정적인 측면을 중심으로 분석해주세요.";
            break;
        case 'risk':
            prompt += "이 회사의 재무적 위험요소와 주의할 점들을 중심으로 분석해주세요.";
            break;
        case 'investment':
            prompt += "투자 관점에서 이 회사의 매력도와 투자 포인트를 분석해주세요.";
            break;
        default:
            prompt += `다음 관점에서 종합적으로 분석해주세요:

1. **재무 건전성**: 자본구조, 유동성, 안정성 분석
2. **수익성**: 매출 성장성, 수익률, 효율성 분석  
3. **성장성**: 전년 대비 성장률, 미래 전망
4. **투자 포인트**: 주요 강점과 주의사항
5. **한줄 요약**: 핵심 메시지

각 항목을 **굵은 글씨**로 구분하고, 구체적인 수치를 인용하여 설명해주세요.
일반인도 이해하기 쉽게 전문용어는 쉽게 풀어서 설명해주세요.`;
    }
    
    return prompt;
}

/**
 * 금액 포맷팅
 */
function formatAmount(amount) {
    if (!amount || amount === 0) return '0';
    
    const absAmount = Math.abs(amount);
    if (absAmount >= 1000000000000) {
        return (amount / 1000000000000).toFixed(1) + '조';
    } else if (absAmount >= 100000000) {
        return (amount / 100000000).toFixed(0) + '억';
    } else {
        return amount.toLocaleString();
    }
}

/**
 * 증감률 계산
 */
function calculateChangeRate(current, previous) {
    if (!previous || previous === 0) return 0;
    return ((current - previous) / previous * 100).toFixed(1);
}

/**
 * 건강상태 체크 API
 */
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'healthy',
        corpCodesLoaded: corpCodes.length > 0,
        apiKeyConfigured: !!process.env.OPEN_DART_API_KEY,
        geminiConfigured: !!process.env.GEMINI_API_KEY
    });
});

// 메인 페이지 라우트
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`🚀 재무제표 시각화 서버가 포트 ${PORT}에서 실행 중입니다.`);
    console.log(`📱 브라우저에서 http://localhost:${PORT} 를 열어보세요.`);
    
    // API 키 설정 상태 확인
    console.log('\n📋 API 키 설정 상태:');
    if (process.env.OPEN_DART_API_KEY) {
        console.log(`✅ Open Dart API 키: 설정됨 (${process.env.OPEN_DART_API_KEY.substring(0, 8)}...)`);
    } else {
        console.warn('⚠️  경고: OPEN_DART_API_KEY가 설정되지 않았습니다.');
    }
    
    if (process.env.GEMINI_API_KEY) {
        console.log(`✅ Gemini API 키: 설정됨 (${process.env.GEMINI_API_KEY.substring(0, 8)}...)`);
        console.log(`🤖 Gemini AI 기능이 활성화되었습니다.`);
    } else {
        console.warn('⚠️  경고: GEMINI_API_KEY가 설정되지 않았습니다.');
        console.log('💡 해결방법: .env 파일에 GEMINI_API_KEY=your_api_key_here 추가');
    }
    
    if (corpCodes.length === 0) {
        console.warn('⚠️  경고: corpCodes.json 파일이 없습니다. 회사 검색이 작동하지 않습니다.');
    }
});
