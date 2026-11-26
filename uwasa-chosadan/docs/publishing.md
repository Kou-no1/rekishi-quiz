# GitHub Pagesで公開する

このアプリは静的ファイルで構成されています。既存教材と一緒に公開する場合は、リポジトリ直下の `uwasa-chosadan/` をそのまま配信します。

1. 教材を更新した場合は `uwasa-chosadan/` で `node scripts/precache.mjs` を実行し、変更したファイルと `precache.js` を同じコミットに含めます。
2. 公開に使うブランチにコミットをプッシュします。リポジトリが既にルートを配信している場合、以下の設定はそのまま使えます。
3. GitHubのリポジトリで **Settings → Pages** を開きます。ブランチから配信する構成では **Build and deployment → Source → Deploy from a branch** を選び、対象ブランチと **/(root)** を指定して保存します。既存のActionsで配信している場合は、その成果物に `uwasa-chosadan/` を含めます。 [GitHub公式の配信元設定](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
4. Pagesが表示するサイトURLの末尾に `uwasa-chosadan/` を加えます。このリポジトリのカスタムドメインでは `https://manabitane.jp/rekishi-quiz/uwasa-chosadan/` です。別のリポジトリのルートにアプリの中身だけを置いた場合は、そのルートURLで開きます。
5. 学校で使用する端末で一度オンライン起動し、設定画面のオフライン準備完了を確認します。児童に事件を指定するときは、教師用画面が生成する `?case=番号` のURLまたはQRコードを配ります。

更新後は開いている調査タブを閉じて再度開くと、新しいService Workerが有効になります。ブラウザのサイトデータを消すと端末の調査記録も消えるため、持ち運ぶ記録は学習記録から書き出してください。
