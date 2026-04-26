pipeline {
    agent any

    tools {
        nodejs 'NodeJS-18'   // Must match the name configured in Jenkins Global Tool Config
    }

    environment {
        APP_DIR   = '/home/ubuntu/express-frontend'
        APP_NAME  = 'express-frontend'
        PORT      = '3000'
        FLASK_URL = 'http://localhost:5000'
    }

    stages {

        stage('Checkout') {
            steps {
                echo '🔄 Pulling latest code from GitHub...'
                git branch: 'main',
                    url: 'https://github.com/<krishet37>/express-frontend.git'
            }
        }

        stage('Install Dependencies') {
            steps {
                echo '📦 Running npm install...'
                sh 'npm ci --prefer-offline || npm install'
            }
        }

        stage('Run Tests') {
            steps {
                echo '🧪 Running Jest tests...'
                sh 'npm test'
            }
        }

        stage('Deploy') {
            steps {
                echo '🚀 Deploying Express application...'
                sh '''
                    cp -r ${WORKSPACE}/. ${APP_DIR}/
                    cd ${APP_DIR}
                    npm ci --production

                    if pm2 list | grep -q "${APP_NAME}"; then
                        pm2 restart ${APP_NAME}
                    else
                        PORT=${PORT} FLASK_URL=${FLASK_URL} pm2 start server.js \
                            --name ${APP_NAME}
                    fi
                    pm2 save
                '''
            }
        }

        stage('Health Check') {
            steps {
                echo '🏥 Verifying Express deployment...'
                sh '''
                    sleep 3
                    STATUS=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:${PORT}/health)
                    if [ "$STATUS" = "200" ]; then
                        echo "✅ Express is healthy (HTTP $STATUS)"
                    else
                        echo "❌ Health check failed (HTTP $STATUS)"
                        exit 1
                    fi
                '''
            }
        }
    }

    post {
        success {
            echo '✅ Express pipeline completed successfully!'
        }
        failure {
            echo '❌ Express pipeline failed. Check the logs above.'
        }
        always {
            echo "📋 Build #${BUILD_NUMBER} finished — ${currentBuild.result}"
        }
    }
}
