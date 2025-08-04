const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const { MongoClient, ReturnDocument } = require("mongodb");
const dotenv = require("dotenv");
var ObjectId = require("mongodb").ObjectId;

dotenv.config();
const uri = process.env.MONGODB_URI;

let client;

async function connectClient() {
  if (!client) {
    client = new MongoClient(uri);
    await client.connect();
  }
}

async function signup(req, res) {
  const { username, password, email } = req.body;
  try {
    await connectClient();
    const db = client.db("GitHubClone");
    const usersCollection = db.collection("users");

    const user = await usersCollection.findOne({ username });
    if (user) {
      return res.status(400).json({ message: "Username already exists!" });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = {
      username,
      password: hashedPassword,
      email,
      repositories: [],
      followedUsers: [],
      starRepos: [],
    };

    const result = await usersCollection.insertOne(newUser);

    const token = jwt.sign(
      { id: result.insertedId },
      process.env.JWT_SECRET_KEY,
      { expiresIn: "1h" }
    );

    res.json({ token, userId: result.insertedId });
  } catch (err) {
    console.error("Error during signup:", err.message);
    res.status(500).send("Server error");
  }
}

async function login(req, res) {
  const { email, password } = req.body;
  try {
    await connectClient();
    const db = client.db("GitHubClone");
    const usersCollection = db.collection("users");

    const user = await usersCollection.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: "Invalid credentials!" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid credentials!" });
    }

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET_KEY, {
      expiresIn: "1h",
    });
    res.json({ token, userId: user._id });
  } catch (err) {
    console.error("Error during login:", err.message);
    res.status(500).send("Server error");
  }
}

async function getAllUsers(req, res) {
  try {
    await connectClient();
    const db = client.db("GitHubClone");
    const usersCollection = db.collection("users");

    const users = await usersCollection.find({}).toArray();
    res.json(users);
  } catch (err) {
    console.error("Error during fetching :", err.message);
    res.status(500).send("Server error");
  }
}

async function getUserProfile(req, res) {
  const currentId = req.params.id;
  console.log("Fetching profile for ID:", currentId);

  try {
    await connectClient();
    const db = client.db("GitHubClone");
    const usersCollection = db.collection("users");

    const user = await usersCollection.findOne({
      _id: new ObjectId(currentId),
    });

    if (!user) {
      console.log("User not found for ID:", currentId);
      return res.status(404).json({ message: "User not found!" });
    }

    res.send(user);
  } catch (err) {
    console.error("Error during fetching user profile : ", err.message);
    return res.status(500).send("Server error");
  }
}

async function updateUserProfile(req, res) {
  const currentId = req.params.id;
  const { email, password } = req.body;

  try {
    await connectClient();
    const db = client.db("GitHubClone");
    const usersCollection = db.collection("users");

    if (!ObjectId.isValid(currentId)) {
      return res.status(400).json({ message: "Invalid User ID format" });
    }

    const user = await usersCollection.findOne({
      _id: new ObjectId(currentId),
    });
    if (!user) {
      return res.status(404).json({ message: "User not found in DB!" });
    }

    let updateFields = {};
    if (email) updateFields.email = email;
    if (password) {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);
      updateFields.password = hashedPassword;
    }

    console.log("Updating fields:", updateFields);

    if (Object.keys(updateFields).length === 0) {
      return res.status(400).json({ message: "No fields to update" });
    }

    const result = await usersCollection.updateOne(
      { _id: new ObjectId(currentId) },
      { $set: updateFields }
    );

    if (result.matchedCount === 0) {
      return res
        .status(404)
        .json({ message: "User not found after update attempt!" });
    }

    // Fetch updated document manually
    const updatedUser = await usersCollection.findOne({
      _id: new ObjectId(currentId),
    });

    // Optional: Remove password from response
    if (updatedUser) delete updatedUser.password;

    res.status(200).json(updatedUser);
  } catch (err) {
    console.error("Error during updating user profile: ", err.message);
    return res.status(500).send("Server error");
  }
}

async function deleteUserProfile(req, res) {
  const currentId = req.params.id;

  try {
    await connectClient();
    const db = client.db("GitHubClone");
    const usersCollection = db.collection("users");

    const result = await usersCollection.deleteOne({
      _id: new ObjectId(currentId),
    });

    if (result.deleteCount == 0) {
      return res.status(404).json({ message: "User not found!" });
    }

    res.send({ message: "User Profile Deleted!" });
  } catch (err) {
    console.error("Error during updating user profile : ", err.message);
    return res.status(500).send("Server error");
  }
}

module.exports = {
  getAllUsers,
  signup,
  login,
  getUserProfile,
  updateUserProfile,
  deleteUserProfile,
};
