const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
const express = require("express");
const cors = require("cors");
const admin = require("firebase-admin");
const app = express();

require("dotenv").config()
//Middle Ware
app.use(cors());
app.use(express.json());

const serviceAccount = require("./serviceKey.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const port = process.env.PORT || 3000;

const uri =
  `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.qbjfswa.mongodb.net/?appName=Cluster0`;

  console.log(process.env.DB_USER);
  console.log(process.env.DB_PASS);
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

const verifyToken = async (req, res, next) => {
  const authorization = req.headers.authorization;

  if (!authorization) {
    return res.status(401).send({
      message: "unauthorized access. Token not found!",
    });
  }

  const token = authorization.split(" ")[1];
  try {
    await admin.auth().verifyIdToken(token);

    next();
  } catch (error) {
    res.status(401).send({
      message: "unauthorized access.",
    });
  }
};

async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    await client.connect();
    // Send a ping to confirm a successful connection
    await client.db("admin").command({ ping: 1 });
    console.log(
      "Pinged your deployment. You successfully connected to MongoDB!",
    );

    const database = client.db("online_learning");
    const coursesCollection = database.collection("courses");
    const downloadCollection = database.collection("downloads");

    // show all data
    app.get("/courses", async (req, res) => {
      const courses = await coursesCollection.find().toArray();
      res.send(courses);
    });

    // latest course show
    app.get("/latest-course", async (req, res) => {
      const courses = await coursesCollection
        .find()
        .sort({ date: -1 }) // latest first
        .limit(6)
        .toArray();
      res.send(courses);
    });

    //one course see details
    app.get("/course-details/:id", async (req, res) => {
      const { id } = req.params;
      const objectId = new ObjectId(id);
      const result = await coursesCollection.findOne({ _id: objectId });
      res.send({
        success: true,
        result,
      });
    });

    // post method
    //  insertOne
    //  insertMany

    app.post("/courses", async (req, res) => {
      const data = req.body;
      const result = await coursesCollection.insertOne(data);
      res.send({
        success: true,
        result,
      });
    });

    // delete
    // deleteOne
    // deleteMany

    app.delete("/courses/:id", async (req, res) => {
      const { id } = req.params;
      const result = await coursesCollection.deleteOne({
        _id: new ObjectId(id),
      });
      res.send({
        success: true,
        result,
      });
    });

    //PUT 
    //updateOne
    //updateMany

    // PUT route: Update a course by ID
    app.put("/courses/:id", async (req, res) => {
      try {
        const { id } = req.params;
        const updatedData = req.body;

        const objectId = new ObjectId(id);
        const filter = { _id: objectId };
        const update = { $set: updatedData };

        const result = await coursesCollection.updateOne(filter, update);

        res.send({
          success: true,
          result, // contains matchedCount and modifiedCount
        });
      } catch (err) {
        console.error("Update failed:", err);
        res.status(500).send({
          success: false,
          message: "Update failed",
          error: err.message,
        });
      }
    });

    //Download added a new collection
    app.post("/downloads/:id", async (req, res) => {
      try {
        const data = req.body;
        const { id } = req.params;

        // 🔒 validate id
        if (!id) {
          return res.status(400).send({
            success: false,
            message: "Course ID is required",
          });
        }

        // ✅ 1. Save download info
        const downloadResult = await downloadCollection.insertOne(data);

        // ✅ 2. Increase download count in courses collection
        const filter = { _id: new ObjectId(id) };
        const update = {
          $inc: { downloads: 1 },
        };

        const updateResult = await coursesCollection.updateOne(filter, update);

        // ✅ 3. Response
        res.send({
          success: true,
          message: "Download successful",
          downloadResult,
          updateResult,
        });
      } catch (error) {
        console.error("Download error:", error);

        res.status(500).send({
          success: false,
          message: "Download failed",
          error: error.message,
        });
      }
    });

    //get korbo jegula download hoice
    app.get("/my-downloads", verifyToken, async (req, res) => {
      const email = req.query.email;
      const result = await downloadCollection
        .find({ downloaded_by: email })
        .toArray();
      res.send(result);
    });

    // Search courses by title
    app.get("/search", async (req, res) => {
      try {
        const search_text = req.query.search || "";
        const result = await coursesCollection
          .find({ title: { $regex: search_text, $options: "i" } })
          .toArray();
        res.send(result);
      } catch (err) {
        console.error(err);
        res.status(500).send({ error: "Search failed" });
      }
    });
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);

app.listen(port, () => {
  console.log(`This app listening on port ${port}`);
});
