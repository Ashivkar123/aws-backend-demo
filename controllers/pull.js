const fs = require("fs").promises;
const path = require("path");
const {
  s3Client,
  S3_BUCKET
} = require("../config/aws-config");

const {
  ListObjectsV2Command,
  GetObjectCommand
} = require("@aws-sdk/client-s3");

async function pullRepo() {
  const repoPath = path.resolve(process.cwd(), ".altamGit");

  try {
    // Ensure base .altamGit directory exists
    await fs.mkdir(repoPath, { recursive: true });

    const listCommand = new ListObjectsV2Command({
      Bucket: S3_BUCKET,
      Prefix: "commits/",
    });

    const data = await s3Client.send(listCommand);
    const objects = data.Contents || [];

    for (const object of objects) {
      const key = object.Key;

      if (!key.endsWith("/")) {
        const getCommand = new GetObjectCommand({
          Bucket: S3_BUCKET,
          Key: key,
        });

        const response = await s3Client.send(getCommand);
        const fileContent = await streamToBuffer(response.Body);

        const targetPath = path.join(repoPath, key);

        // Ensure the directory exists
        const targetDir = path.dirname(targetPath);
        await fs.mkdir(targetDir, { recursive: true });

        // Write the file
        await fs.writeFile(targetPath, fileContent);
        console.log(`✅ Pulled: ${key}`);
      }
    }

    console.log("✅ All commits pulled from S3.");
  } catch (err) {
    console.error("❌ Unable to pull:", err);
  }
}

function streamToBuffer(stream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    stream.on("data", chunk => chunks.push(chunk));
    stream.on("error", reject);
    stream.on("end", () => resolve(Buffer.concat(chunks)));
  });
}

module.exports = { pullRepo };
