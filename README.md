# 📊 재무제표 시각화 대시보드

Open DART API와 Google Gemini AI를 활용한 한국 기업 재무분석 웹 애플리케이션

## ✨ 주요 기능

- 🔍 **기업 검색**: 한국 상장기업 실시간 검색 (대소문자/띄어쓰기 무관)
- 📈 **재무데이터 시각화**: 재무상태표, 손익계산서 인터랙티브 차트
- 🤖 **AI 재무분석**: Google Gemini AI 기반 전문가급 재무분석
- 📊 **실시간 데이터**: Open DART API를 통한 최신 재무정보

## 🚀 시작하기

### 환경 설정

1. **의존성 설치**
   ```bash
   npm install
   ```

2. **환경변수 설정**
   ```bash
   cp config.env .env
   ```
   
   `.env` 파일에서 API 키 설정:
   - `OPEN_DART_API_KEY`: [Open DART](https://opendart.fss.or.kr)에서 발급
   - `GEMINI_API_KEY`: [Google AI Studio](https://makersuite.google.com)에서 발급

3. **서버 실행**
   ```bash
   npm start
   ```

4. **브라우저 접속**
   ```
   http://localhost:3000
   ```

## 📋 API 키 발급 방법

### Open DART API 키
1. https://opendart.fss.or.kr 접속
2. 회원가입 및 로그인
3. "인증키 신청/관리" → "인증키 신청"
4. 40자리 API 키 발급

### Google Gemini API 키
1. https://makersuite.google.com/app/apikey 접속
2. Google 계정으로 로그인
3. "Create API Key" 클릭
4. API 키 발급

## 🛠 기술 스택

- **Backend**: Node.js, Express.js
- **Frontend**: Vanilla JavaScript, Tailwind CSS, Chart.js
- **AI**: Google Gemini AI
- **Data**: Open DART API
- **Deployment**: Render/Railway/Heroku 지원

## 📱 사용 예시

1. **기업 검색**: "삼성전자", "SAMSUNG", "samsung" 등 유연한 검색
2. **분석 조건 설정**: 사업연도, 보고서 유형 선택
3. **AI 분석**: 종합분석, 강점분석, 리스크분석, 투자분석 중 선택
4. **결과 확인**: 차트와 AI 분석 리포트 확인

## 🔒 보안

- SSL 인증서 검증 비활성화 (Open DART API 호환성)
- 환경변수를 통한 API 키 보안 관리
- CORS 설정으로 안전한 API 접근

## 📄 라이선스

MIT License

---

Made with ❤️ for better financial insights